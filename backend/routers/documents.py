"""Document Gatekeeper verification endpoint."""

from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from backend.core.events import record_event, record_ticket
from backend.core.validators import verify_document_against_shipment
from backend.db.database import get_session
from backend.db.models import ShipmentTable
from backend.schemas.common import TicketSeverity
from backend.schemas.shipment import DocumentCheckRequest

router = APIRouter(prefix="/api/documents", tags=["Document Gatekeeper"])


@router.post("/verify")
def verify_document(
    payload: DocumentCheckRequest,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    row = session.get(ShipmentTable, payload.shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{payload.shipment_id}' not found")

    shipment = row.to_schema()
    is_valid, discrepancies = verify_document_against_shipment(payload, shipment)

    if not is_valid:
        assigned_cha = row.assigned_lsps_json.get("customs_broker", "customs-broker-queue")
        ticket = record_ticket(
            session,
            shipment_id=payload.shipment_id,
            title=f"Document discrepancy in {payload.doc_type}",
            description="; ".join(discrepancies),
            created_by_agent="document-gatekeeper",
            assigned_to_agent=assigned_cha,
            severity=TicketSeverity.BLOCKING,
            rule_hit="deterministic_document_math_check",
        )
        record_event(
            session,
            event_type="DOCUMENT_VERIFICATION_FAILED",
            source_agent="document-gatekeeper",
            target_agent=assigned_cha,
            shipment_id=payload.shipment_id,
            payload={
                "doc_type": payload.doc_type,
                "discrepancies": discrepancies,
                "ticket_id": ticket.ticket_id,
            },
        )
        session.commit()
        return {
            "verified": False,
            "shipment_id": payload.shipment_id,
            "doc_type": payload.doc_type,
            "discrepancies": discrepancies,
            "ticket": ticket.model_dump(mode="json"),
        }

    doc_key = payload.doc_type.strip().lower()
    if doc_key not in row.available_docs_json:
        row.available_docs_json = sorted([*row.available_docs_json, doc_key])
        session.add(row)

    record_event(
        session,
        event_type="DOCUMENT_VERIFIED",
        source_agent="document-gatekeeper",
        target_agent="milestone-coordinator",
        shipment_id=payload.shipment_id,
        payload={
            "doc_type": doc_key,
            "available_docs": row.available_docs_json,
        },
    )
    session.commit()
    return {
        "verified": True,
        "shipment_id": payload.shipment_id,
        "doc_type": doc_key,
        "discrepancies": [],
        "available_docs": row.available_docs_json,
    }
