"""Ambient Channel Ingestion & Softlink Logi-Sys Adapter Export endpoints."""

import csv
import io
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from sqlmodel import Session

from backend.core.events import record_event
from backend.core.validators import parse_channel_deterministically
from backend.db.database import get_session
from backend.db.models import ShipmentTable, WorkflowMappingTable
from backend.schemas.agent_bus import ChannelIngestRequest
from backend.schemas.common import ChannelType
from backend.schemas.sutra import PasteConfirmProposal

router = APIRouter(tags=["Ingestion & Softlink Adapter"])


class PasteConfirmRequest(BaseModel):
    raw_text: str
    company_id: str = "LSP-TR-001"
    shipment_id: str | None = None


@router.post("/api/webhooks/whatsapp")
def whatsapp_webhook(
    payload: Dict[str, Any],
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Inbound WhatsApp Cloud API webhook bridged to deterministic parser & AgentEvent log."""
    raw_text = ""
    if "entry" in payload:
        try:
            msg = payload["entry"][0]["changes"][0]["value"]["messages"][0]
            raw_text = msg.get("text", {}).get("body", "")
        except (IndexError, KeyError, TypeError):
            raw_text = str(payload)
    else:
        raw_text = str(payload.get("raw_text") or payload.get("body") or payload)

    company_id = str(payload.get("company_id", "LSP-TR-001"))
    shipment_id = payload.get("shipment_id")
    ingest_req = ChannelIngestRequest(
        company_id=company_id,
        shipment_id=shipment_id,
        channel=ChannelType.WHATSAPP,
        raw_text=raw_text,
    )
    return ingest_channel_message(ingest_req, session)


@router.post("/api/ai/paste-confirm", response_model=PasteConfirmProposal)
def paste_confirm(
    payload: PasteConfirmRequest,
    session: Session = Depends(get_session),
) -> PasteConfirmProposal:
    """Extract WhatsApp/Hinglish text into confirmable chips without auto-writing shipment state."""
    mapping_row = session.get(WorkflowMappingTable, payload.company_id)
    mapping_schema = mapping_row.to_schema() if mapping_row else None
    ingest_req = ChannelIngestRequest(
        company_id=payload.company_id,
        shipment_id=payload.shipment_id,
        channel=ChannelType.WHATSAPP,
        raw_text=payload.raw_text,
    )
    parsed, _telemetry = parse_channel_deterministically(ingest_req, mapping_schema)

    proposed_fields: Dict[str, Any] = {
        k: v
        for k, v in parsed.items()
        if k not in {"company_id", "channel", "raw_text", "needs_llm_fallback"} and v is not None
    }
    low_confidence: List[str] = []
    if not proposed_fields.get("detected_milestone"):
        low_confidence.append("detected_milestone")
    if not proposed_fields.get("shipment_id"):
        low_confidence.append("shipment_id")

    return PasteConfirmProposal(
        raw_text=payload.raw_text,
        proposed_fields=proposed_fields,
        low_confidence_fields=low_confidence,
        requires_human_confirmation=True,
    )


@router.post("/api/ingest/channel")
def ingest_channel_message(
    payload: ChannelIngestRequest,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    mapping_row = session.get(WorkflowMappingTable, payload.company_id)
    mapping_schema = mapping_row.to_schema() if mapping_row else None

    parsed, telemetry = parse_channel_deterministically(payload, mapping_schema)

    if mapping_row is not None and telemetry.estimated_cost_usd == 0.0:
        mapping_row.hit_count += 1
        session.add(mapping_row)

    shipment_id = parsed.get("shipment_id") or payload.shipment_id or "UNASSIGNED"
    event = record_event(
        session,
        event_type="CHANNEL_INGESTED",
        source_agent=f"{payload.channel.value}-ingestor",
        target_agent="milestone-coordinator",
        shipment_id=shipment_id,
        payload=parsed,
        telemetry=telemetry,
    )
    session.commit()

    return {
        "status": "parsed",
        "event_id": event.event_id,
        "shipment_id": shipment_id,
        "parsed": parsed,
        "telemetry": telemetry.model_dump(mode="json"),
    }


@router.get("/api/adapters/logisys/export/{shipment_id}")
def export_logisys_payload(
    shipment_id: str,
    format: str = Query(default="json", pattern="^(json|csv)$"),
    session: Session = Depends(get_session),
):
    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    shipment = row.to_schema()

    total_cartons = sum(i.cartons for i in shipment.items)
    total_net_kg = round(sum(i.net_weight_kg for i in shipment.items), 2)
    total_gross_kg = round(sum(i.gross_weight_kg for i in shipment.items), 2)

    logisys_record = {
        "JobNo": shipment.shipment_id,
        "ExporterName": shipment.exporter_name,
        "POL": shipment.origin_locode,
        "POD": shipment.destination_locode,
        "Incoterm": shipment.incoterm.value,
        "ContainerType": shipment.container_type,
        "MilestoneStatus": shipment.status.value,
        "Currency": shipment.currency.value,
        "InvoiceValue": shipment.invoice_total,
        "TotalPackages": total_cartons,
        "NetWeightKg": total_net_kg,
        "GrossWeightKg": total_gross_kg,
        "HSCodeList": ",".join(i.hs_code for i in shipment.items),
        "DocumentsAvailable": ",".join(shipment.available_docs),
        "AssignedPartners": shipment.assigned_lsps,
    }

    if format == "csv":
        buf = io.StringIO()
        flat = {k: (str(v) if isinstance(v, dict) else v) for k, v in logisys_record.items()}
        writer = csv.DictWriter(buf, fieldnames=list(flat.keys()))
        writer.writeheader()
        writer.writerow(flat)
        return PlainTextResponse(content=buf.getvalue(), media_type="text/csv")

    return {"adapter": "softlink_logisys_v1", "record": logisys_record}
