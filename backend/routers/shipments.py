"""Shipments & Milestone FSM endpoints."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from backend.core.events import make_id, record_event, record_ticket
from backend.core.state_machine import validate_transition
from backend.core.validators import validate_shipment_domain_rules
from backend.db.database import get_session
from backend.db.models import ShipmentTable
from backend.schemas.common import ShipmentStatus, TicketSeverity
from backend.schemas.shipment import (
    MilestoneUpdateRequest,
    ShipmentCreate,
    ShipmentRecord,
)

router = APIRouter(prefix="/api/shipments", tags=["Shipments"])


@router.get("", response_model=List[ShipmentRecord])
def list_shipments(session: Session = Depends(get_session)) -> List[ShipmentRecord]:
    rows = session.exec(select(ShipmentTable).order_by(ShipmentTable.created_at.desc())).all()
    return [row.to_schema() for row in rows]


@router.post("", response_model=ShipmentRecord, status_code=201)
def create_shipment(
    payload: ShipmentCreate,
    session: Session = Depends(get_session),
) -> ShipmentRecord:
    domain_errors = validate_shipment_domain_rules(payload)
    if domain_errors:
        raise HTTPException(status_code=422, detail={"errors": domain_errors})

    shipment = ShipmentRecord(
        shipment_id=make_id("SHP"),
        **payload.model_dump(),
        status=ShipmentStatus.RFQ_SENT,
        available_docs=[],
        assigned_lsps={},
    )
    session.add(ShipmentTable.from_schema(shipment))
    record_event(
        session,
        event_type="SHIPMENT_CREATED",
        source_agent="xportpro-workspace",
        target_agent="partner-matcher-agent",
        shipment_id=shipment.shipment_id,
        payload={
            "origin": shipment.origin_locode,
            "destination": shipment.destination_locode,
            "incoterm": shipment.incoterm.value,
            "invoice_total": shipment.invoice_total,
        },
    )
    session.commit()
    return shipment


@router.get("/{shipment_id}", response_model=ShipmentRecord)
def get_shipment(
    shipment_id: str,
    session: Session = Depends(get_session),
) -> ShipmentRecord:
    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    return row.to_schema()


@router.post("/{shipment_id}/milestones", response_model=ShipmentRecord)
def update_milestone(
    shipment_id: str,
    payload: MilestoneUpdateRequest,
    session: Session = Depends(get_session),
) -> ShipmentRecord:
    if payload.shipment_id != shipment_id:
        raise HTTPException(
            status_code=422,
            detail=f"Path shipment_id '{shipment_id}' does not match body shipment_id '{payload.shipment_id}'",
        )

    row = session.get(ShipmentTable, shipment_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")

    current_status = ShipmentStatus(row.status)
    combined_docs = list({*row.available_docs_json, *(d.strip().lower() for d in payload.document_refs)})

    is_valid, reason = validate_transition(
        current=current_status,
        target=payload.target_status,
        available_docs=combined_docs,
    )
    if not is_valid:
        assigned_actor = row.assigned_lsps_json.get(
            payload.actor_role.value,
            payload.actor_role.value,
        )
        ticket = record_ticket(
            session,
            shipment_id=shipment_id,
            title=f"Blocked milestone {current_status.value} -> {payload.target_status.value}",
            description=reason,
            created_by_agent="milestone-fsm-gatekeeper",
            assigned_to_agent=assigned_actor,
            severity=TicketSeverity.BLOCKING,
            rule_hit="state_machine_validate_transition",
        )
        record_event(
            session,
            event_type="MILESTONE_BLOCKED",
            source_agent=f"{payload.source_channel.value}-adapter",
            target_agent="milestone-fsm-gatekeeper",
            shipment_id=shipment_id,
            payload={
                "current_status": current_status.value,
                "attempted_status": payload.target_status.value,
                "reason": reason,
                "ticket_id": ticket.ticket_id,
            },
        )
        session.commit()
        raise HTTPException(
            status_code=422,
            detail={
                "message": reason,
                "ticket_id": ticket.ticket_id,
                "ticket": ticket.model_dump(mode="json"),
            },
        )

    row.status = payload.target_status.value
    row.available_docs_json = sorted(combined_docs)
    session.add(row)

    record_event(
        session,
        event_type="MILESTONE_UPDATED",
        source_agent=f"{payload.source_channel.value}-adapter",
        target_agent="milestone-coordinator",
        shipment_id=shipment_id,
        payload={
            "from_status": current_status.value,
            "to_status": payload.target_status.value,
            "actor_role": payload.actor_role.value,
            "notes": payload.notes,
        },
    )
    session.commit()
    session.refresh(row)
    return row.to_schema()
