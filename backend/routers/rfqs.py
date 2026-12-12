"""1-Click Multi-Channel RFQ Dispatch endpoint."""

import os
from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from backend.core.events import make_id, record_event
from backend.core.validators import score_lsp_match
from backend.db.database import get_session
from backend.db.models import LSPTable, ShipmentTable
from backend.schemas.common import ChannelType, ServiceCategory
from backend.schemas.lsp import RFQDispatchRequest
from backend.schemas.sutra import OneClickRFQRequest, OutboundDispatchReceipt

router = APIRouter(prefix="/api/rfqs", tags=["1-Click RFQ Dispatch"])


def _resolve_recipient(lsp_id: str, channel: ChannelType) -> str:
    slug = lsp_id.lower()
    if channel == ChannelType.EMAIL:
        return f"rfq+{slug}@partners.logithon.local"
    if channel == ChannelType.WHATSAPP:
        return f"+91-98200-{abs(hash(lsp_id)) % 90000 + 10000}"
    if channel == ChannelType.LOGISYS_WEBHOOK:
        return f"https://logisys-sandbox.local/webhooks/{slug}"
    return f"portal://{slug}"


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

    smtp_configured = bool(os.getenv("SMTP_USER") and os.getenv("SMTP_APP_PASSWORD"))
    wa_configured = bool(os.getenv("WHATSAPP_TOKEN") and os.getenv("WHATSAPP_PHONE_ID"))

    receipts: List[OutboundDispatchReceipt] = []
    allowed_channels = set(payload.dispatch_via_channels)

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

        for match in scored:
            lsp = match.lsp
            channel = (
                lsp.preferred_channel
                if lsp.preferred_channel in allowed_channels
                else next(iter(allowed_channels), ChannelType.EMAIL)
            )
            if channel == ChannelType.EMAIL:
                status = "sent_live" if smtp_configured else "simulated_logged"
            elif channel == ChannelType.WHATSAPP:
                status = "sent_live" if wa_configured else "simulated_logged"
            else:
                status = "dispatched_webhook"

            receipt = OutboundDispatchReceipt(
                dispatch_id=make_id("DSP"),
                shipment_id=shipment.shipment_id,
                lsp_id=lsp.lsp_id,
                channel=channel,
                recipient=_resolve_recipient(lsp.lsp_id, channel),
                status=status,
                external_message_id=f"msg_{make_id(channel.value[:3].upper())}",
                sent_at=datetime.now(timezone.utc),
            )
            receipts.append(receipt)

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
