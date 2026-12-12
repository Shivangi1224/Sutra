"""Sutra Cargo Passport Lenses, Transport Extract, Reverse Clock, Conflict Radar, Quote Lock & Sight Receipts."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlmodel import Session, select

from backend.core.events import record_event, record_ticket
from backend.core.lenses import build_reverse_clock, build_transport_extract, project_passport
from backend.db.database import get_session
from backend.db.models import (
    DocumentSightReceiptTable,
    QuantityConflictTable,
    QuoteLockTable,
    QuoteTable,
    ShipmentTable,
)
from backend.schemas.common import DocumentSightStatus, LensRole, TicketSeverity
from backend.schemas.sutra import (
    ConflictResolveRequest,
    DocumentSightReceipt,
    QuantityConflict,
    QuoteDriftAlert,
    QuoteLockRecord,
    ReverseClockStep,
    TransportExtract,
)

router = APIRouter(tags=["Sutra Cargo Passport"])


class QuoteLockRequest(BaseModel):
    inclusions: List[str] = []
    attempted_total_inr: Optional[float] = None


class DocumentSightRequest(BaseModel):
    sighted_by: str = "CHA Reviewer"
    role: Optional[LensRole] = None


@router.get("/api/shipments/{shipment_id}/lens/{role}")
def get_shipment_lens(
    shipment_id: str,
    role: LensRole,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")

    shipment = row.to_schema()
    docs = [
        d.to_schema()
        for d in session.exec(
            select(DocumentSightReceiptTable).where(DocumentSightReceiptTable.shipment_id == shipment_id)
        ).all()
    ]
    conflicts = [
        c.to_schema()
        for c in session.exec(
            select(QuantityConflictTable).where(QuantityConflictTable.shipment_id == shipment_id)
        ).all()
    ]
    return project_passport(shipment, role, docs=docs, conflicts=conflicts)


@router.get("/api/shipments/{shipment_id}/transport-extract", response_model=TransportExtract)
def get_transport_extract(
    shipment_id: str,
    session: Session = Depends(get_session),
) -> TransportExtract:
    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    return build_transport_extract(row.to_schema())


@router.get("/api/shipments/{shipment_id}/clock", response_model=List[ReverseClockStep])
def get_reverse_clock(
    shipment_id: str,
    session: Session = Depends(get_session),
) -> List[ReverseClockStep]:
    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    return build_reverse_clock(row.to_schema())


@router.get("/api/shipments/{shipment_id}/conflicts", response_model=List[QuantityConflict])
def list_shipment_conflicts(
    shipment_id: str,
    session: Session = Depends(get_session),
) -> List[QuantityConflict]:
    if session.get(ShipmentTable, shipment_id) is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    rows = session.exec(
        select(QuantityConflictTable)
        .where(QuantityConflictTable.shipment_id == shipment_id)
        .order_by(QuantityConflictTable.created_at.desc())
    ).all()
    return [row.to_schema() for row in rows]


@router.post("/api/conflicts/{conflict_id}/resolve", response_model=QuantityConflict)
def resolve_conflict(
    conflict_id: str,
    payload: ConflictResolveRequest,
    session: Session = Depends(get_session),
) -> QuantityConflict:
    row = session.get(QuantityConflictTable, conflict_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Conflict '{conflict_id}' not found")

    row.status = payload.status.value
    row.resolution_note = payload.resolution_note
    session.add(row)

    record_event(
        session,
        event_type="CONFLICT_RESOLVED",
        source_agent="exporter-workspace",
        target_agent="milestone-coordinator",
        shipment_id=row.shipment_id,
        payload={
            "conflict_id": conflict_id,
            "resolution_status": payload.status.value,
            "resolution_note": payload.resolution_note,
            "revised_value": payload.revised_value,
        },
    )
    session.commit()
    session.refresh(row)
    return row.to_schema()


@router.post("/api/quotes/{quote_id}/lock", response_model=QuoteLockRecord)
def lock_quote(
    quote_id: str,
    payload: Optional[QuoteLockRequest] = Body(default=None),
    attempted_total_inr: Optional[float] = Query(default=None),
    session: Session = Depends(get_session),
) -> QuoteLockRecord:
    quote_row = session.get(QuoteTable, quote_id)
    if quote_row is None:
        raise HTTPException(status_code=404, detail=f"Quote '{quote_id}' not found")

    check_total = attempted_total_inr
    if check_total is None and payload is not None:
        check_total = payload.attempted_total_inr

    existing_lock = session.get(QuoteLockTable, quote_id)
    if existing_lock is not None:
        if check_total is not None and abs(check_total - existing_lock.locked_total_inr) > 1.0:
            drift_pct = round(
                ((check_total - existing_lock.locked_total_inr) / existing_lock.locked_total_inr) * 100.0,
                2,
            )
            alert = QuoteDriftAlert(
                quote_id=quote_id,
                shipment_id=existing_lock.shipment_id,
                locked_total_inr=existing_lock.locked_total_inr,
                attempted_total_inr=check_total,
                drift_pct=drift_pct,
                is_blocked=True,
                message=(
                    f"Blocked post-award rate drift ({drift_pct:+.2f}%): locked INR "
                    f"{existing_lock.locked_total_inr} vs attempted INR {check_total}"
                ),
            )
            record_ticket(
                session,
                shipment_id=existing_lock.shipment_id,
                title=f"Quote Drift Blocked on {quote_id} ({drift_pct:+.2f}%)",
                description=alert.message,
                created_by_agent="quote-lock-guardrail",
                assigned_to_agent=existing_lock.lsp_id,
                severity=TicketSeverity.BLOCKING,
                rule_hit="quote_lock_drift_block",
            )
            record_event(
                session,
                event_type="QUOTE_DRIFT_BLOCKED",
                source_agent="quote-lock-guardrail",
                target_agent="exporter-workspace",
                shipment_id=existing_lock.shipment_id,
                payload=alert.model_dump(mode="json"),
            )
            session.commit()
            raise HTTPException(status_code=409, detail=alert.model_dump(mode="json"))
        return existing_lock.to_schema()

    inclusions = payload.inclusions if payload and payload.inclusions else [
        "Ocean Freight",
        "Origin THC",
        "Bill of Lading Fee",
        "Customs Filing",
    ]
    lock = QuoteLockRecord(
        quote_id=quote_id,
        shipment_id=quote_row.shipment_id,
        lsp_id=quote_row.lsp_id,
        locked_total_inr=quote_row.total_inr,
        inclusions=inclusions,
        locked_at=datetime.now(timezone.utc),
    )
    session.add(QuoteLockTable.from_schema(lock))
    record_event(
        session,
        event_type="QUOTE_LOCKED",
        source_agent="exporter-workspace",
        target_agent="quote-lock-guardrail",
        shipment_id=quote_row.shipment_id,
        payload={
            "quote_id": quote_id,
            "lsp_id": quote_row.lsp_id,
            "locked_total_inr": lock.locked_total_inr,
        },
    )
    session.commit()
    return lock


@router.post("/api/documents/{doc_id}/sight", response_model=DocumentSightReceipt)
def sight_document(
    doc_id: str,
    payload: Optional[DocumentSightRequest] = Body(default=None),
    session: Session = Depends(get_session),
) -> DocumentSightReceipt:
    row = session.get(DocumentSightReceiptTable, doc_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Document '{doc_id}' not found")

    sighted_by = payload.sighted_by if payload else "Authorized Reviewer"
    row.sight_status = DocumentSightStatus.SIGHTED.value
    row.sighted_by = sighted_by
    row.sighted_at = datetime.now(timezone.utc)
    if payload and payload.role and payload.role.value not in row.shared_with_roles_json:
        row.shared_with_roles_json = [*row.shared_with_roles_json, payload.role.value]

    session.add(row)
    record_event(
        session,
        event_type="DOCUMENT_SIGHTED",
        source_agent="document-sight-receipts",
        target_agent="exporter-workspace",
        shipment_id=row.shipment_id,
        payload={"doc_id": doc_id, "doc_type": row.doc_type, "sighted_by": sighted_by},
    )
    session.commit()
    session.refresh(row)
    return row.to_schema()
