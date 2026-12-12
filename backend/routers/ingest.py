"""Ambient Channel Ingestion & Softlink Logi-Sys Adapter Export endpoints."""

import csv
import io
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from sqlmodel import Session

from backend.agents.orchestrator import default_orchestrator
from backend.core.events import record_event
from backend.core.validators import parse_channel_deterministically
from backend.db.database import get_session
from backend.db.models import ShipmentTable, WorkflowMappingTable
from backend.schemas.agent_bus import ChannelIngestRequest
from backend.schemas.common import ChannelType, ExecutionMode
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
    """Inbound WhatsApp Cloud API webhook bridged via ChannelDispatchAgent & deterministic parser."""
    ingest_req = default_orchestrator.dispatcher.parse_whatsapp_cloud_webhook(payload)
    if payload.get("company_id"):
        ingest_req.company_id = str(payload["company_id"])
    if payload.get("shipment_id"):
        ingest_req.shipment_id = str(payload["shipment_id"])
    return ingest_channel_message(ingest_req, session)


@router.post("/api/ai/paste-confirm", response_model=PasteConfirmProposal)
def paste_confirm(
    payload: PasteConfirmRequest,
    session: Session = Depends(get_session),
) -> PasteConfirmProposal:
    """Extract WhatsApp/Hinglish text via PasteConfirmAgent (regex first, Ollama qwen2.5:7b fallback)."""
    proposal, telemetry = default_orchestrator.paste_confirm.propose(payload.raw_text)
    if payload.shipment_id and "shipment_id" not in proposal.proposed_fields:
        proposal.proposed_fields["shipment_id"] = payload.shipment_id
        proposal.low_confidence_fields = [
            f for f in proposal.low_confidence_fields if f != "shipment_id"
        ]

    record_event(
        session,
        event_type="PASTE_CONFIRM_PROPOSED",
        source_agent="paste-confirm-agent",
        target_agent="exporter-workspace",
        shipment_id=str(proposal.proposed_fields.get("shipment_id") or payload.shipment_id or "UNASSIGNED"),
        payload={
            "proposed_fields": proposal.proposed_fields,
            "low_confidence_fields": proposal.low_confidence_fields,
        },
        telemetry=telemetry,
    )
    session.commit()
    return proposal


@router.post("/api/ingest/channel")
def ingest_channel_message(
    payload: ChannelIngestRequest,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    mapping_row = session.get(WorkflowMappingTable, payload.company_id)
    result = default_orchestrator.ingestion.ingest(payload)
    telemetry = result["telemetry"]

    parsed: Dict[str, Any] = dict(result.get("parsed") or {})
    if not parsed and result.get("ticket") is not None:
        ticket = result["ticket"]
        parsed = {"escalated_ticket_id": ticket.ticket_id, "title": ticket.title}

    if (
        mapping_row is not None
        and telemetry.execution_mode == ExecutionMode.DETERMINISTIC
        and telemetry.estimated_cost_usd == 0.0
    ):
        mapping_row.hit_count += 1
        session.add(mapping_row)

    parsed_sid = str(parsed.get("shipment_id") or "")
    if payload.shipment_id and (not parsed_sid or not parsed_sid.upper().startswith("SHP-")):
        shipment_id = payload.shipment_id
    else:
        shipment_id = parsed_sid or payload.shipment_id or "UNASSIGNED"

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
        "kind": result.get("kind", "parsed"),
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
