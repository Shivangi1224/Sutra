"""Softlink Global Logi-Sys JSON/CSV bidirectional adapter."""

import csv
import io
from typing import Any, Dict

from backend.schemas.common import ShipmentStatus
from backend.schemas.shipment import ShipmentRecord

# Standard Logi-Sys event code mapping
LOGISYS_EVENT_TO_STATUS: Dict[str, ShipmentStatus] = {
    "RFQ_OPEN": ShipmentStatus.RFQ_SENT,
    "QT_ACC": ShipmentStatus.QUOTE_ACCEPTED,
    "BKG_CONF": ShipmentStatus.BOOKED,
    "STUFF_DONE": ShipmentStatus.CARTING,
    "SB_FILED": ShipmentStatus.CUSTOMS_FILED,
    "LEO_ISSUED": ShipmentStatus.LEO_GRANTED,
    "PORT_GATE_IN": ShipmentStatus.GATE_IN,
    "SOB": ShipmentStatus.VESSEL_SAILED,
    "POD_DELIVERED": ShipmentStatus.DELIVERED,
}

STATUS_TO_LOGISYS_EVENT: Dict[ShipmentStatus, str] = {
    v: k for k, v in LOGISYS_EVENT_TO_STATUS.items()
}


def export_shipment_to_logisys(shipment: ShipmentRecord) -> Dict[str, Any]:
    """Convert canonical XportPRO/Logithon ShipmentRecord to Logi-Sys job JSON."""
    total_gross = round(sum(i.gross_weight_kg for i in shipment.items), 2)
    total_net = round(sum(i.net_weight_kg for i in shipment.items), 2)
    total_cartons = sum(i.cartons for i in shipment.items)

    return {
        "SourceSystem": "XportPRO-LogithonBridge",
        "JobReference": shipment.shipment_id,
        "ShipperName": shipment.exporter_name,
        "Routing": {
            "POL": shipment.origin_locode,
            "POD": shipment.destination_locode,
            "Incoterm": shipment.incoterm.value,
            "ContainerType": shipment.container_type,
        },
        "CargoSummary": {
            "TotalCartons": total_cartons,
            "NetWeightKg": total_net,
            "GrossWeightKg": total_gross,
            "InvoiceValue": shipment.invoice_total,
            "Currency": shipment.currency.value,
            "HSCodes": sorted({i.hs_code for i in shipment.items}),
        },
        "CurrentEventCode": STATUS_TO_LOGISYS_EVENT.get(shipment.status, "UNKNOWN"),
        "AssignedPartners": shipment.assigned_lsps,
    }


def export_shipment_to_logisys_csv(shipment: ShipmentRecord) -> str:
    """Export shipment summary as a Logi-Sys-compatible CSV row."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["JobReference", "ShipperName", "POL", "POD", "Incoterm", "ContainerType", "InvoiceTotal", "Currency", "EventCode"]
    )
    writer.writerow(
        [
            shipment.shipment_id,
            shipment.exporter_name,
            shipment.origin_locode,
            shipment.destination_locode,
            shipment.incoterm.value,
            shipment.container_type,
            shipment.invoice_total,
            shipment.currency.value,
            STATUS_TO_LOGISYS_EVENT.get(shipment.status, "UNKNOWN"),
        ]
    )
    return buf.getvalue()


def parse_logisys_webhook(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Deterministically parse an incoming Softlink Logi-Sys webhook payload."""
    job_ref = payload.get("JobReference") or payload.get("JobNo")
    event_code = str(payload.get("EventCode", "")).strip().upper()
    target_status = LOGISYS_EVENT_TO_STATUS.get(event_code)

    return {
        "shipment_id": job_ref,
        "target_status": target_status,
        "port_locode": str(payload.get("PortCode", "")).strip().upper() or None,
        "remarks": payload.get("Remarks") or f"Logi-Sys event {event_code}",
        "doc_ref": payload.get("DocumentRef"),
    }
