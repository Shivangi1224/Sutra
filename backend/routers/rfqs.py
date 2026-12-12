"""1-Click Multi-Channel RFQ Dispatch endpoint wired to ChannelDispatchAgent."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from backend.agents.orchestrator import default_orchestrator
from backend.core.events import record_event
from backend.core.validators import score_lsp_match
from backend.db.database import get_session
from backend.db.models import LSPTable, ShipmentTable
from backend.schemas.common import ServiceCategory
from backend.schemas.lsp import LSPProfile, RFQDispatchRequest
from backend.schemas.sutra import OneClickRFQRequest, OutboundDispatchReceipt

router = APIRouter(prefix="/api/rfqs", tags=["1-Click RFQ Dispatch"])


@router.post("/one-click", response_model=List[OutboundDispatchReceipt])
def dispatch_one_click_rfq(
    payload: OneClickRFQRequest,
    session: Session = Depends(get_session),
) -> List[OutboundDispatchReceipt]:
    shipment_row = session.get(ShipmentTable, payload.shipment_id)
    if shipment_row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{payload.shipment_id}' not found")

    shipment = shipment_row.to_schema()
    all_lsps = [row.to_schema() for row in session.exec(select(LSPTable)).all()]
    selected_lsps: List[LSPProfile] = []

    for cat_str in payload.service_categories:
        try:
            cat_enum = ServiceCategory(cat_str)
        except ValueError:
            continue

        rfq_req = RFQDispatchRequest(
            shipment_id=shipment.shipment_id,
            origin_locode=shipment.origin_locode,
            destination_locode=shipment.destination_locode,
            service_category=cat_enum,
            container_type=shipment.container_type,
            cargo_category=shipment.items[0].description.split()[0].lower() if shipment.items else "general",
        )
        candidates = [lsp for lsp in all_lsps if lsp.service_category == cat_enum]
        scored = sorted(
            (score_lsp_match(lsp, rfq_req) for lsp in candidates),
            key=lambda r: r.match_score,
            reverse=True,
        )[: payload.max_providers_per_category]
        selected_lsps.extend(m.lsp for m in scored)

    receipts = default_orchestrator.dispatcher.dispatch_one_click_rfq(
        shipment,
        selected_lsps,
        channels=payload.dispatch_via_channels,
    )

    record_event(
        session,
        event_type="ONE_CLICK_RFQ_DISPATCHED",
        source_agent="channel-dispatch-agent",
        target_agent="partner-matcher-agent",
        shipment_id=shipment.shipment_id,
        payload={
            "categories": payload.service_categories,
            "dispatch_count": len(receipts),
            "channels_used": sorted({r.channel.value for r in receipts}),
        },
    )
    session.commit()
    return receipts
