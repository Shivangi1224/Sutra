"""Ambient Channel Ingestion & Softlink Logi-Sys Adapter Export endpoints."""

import csv
import io
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlmodel import Session

from backend.core.events import record_event
from backend.core.validators import parse_channel_deterministically
from backend.db.database import get_session
from backend.db.models import ShipmentTable, WorkflowMappingTable
from backend.schemas.agent_bus import ChannelIngestRequest

router = APIRouter(tags=["Ingestion & Softlink Adapter"])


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
