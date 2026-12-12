"""Agent-to-Agent Event Bus, Coordination Tickets, and Cost Telemetry endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select

from backend.db.database import get_session
from backend.db.models import AgentEventTable, CoordinationTicketTable
from backend.schemas.agent_bus import AgentEvent, CoordinationTicket
from backend.schemas.common import ExecutionMode

router = APIRouter(tags=["Events, Tickets & Telemetry"])


@router.get("/api/events", response_model=List[AgentEvent])
def list_events(
    shipment_id: Optional[str] = Query(default=None),
    session: Session = Depends(get_session),
) -> List[AgentEvent]:
    stmt = select(AgentEventTable).order_by(AgentEventTable.created_at.desc())
    if shipment_id:
        stmt = stmt.where(AgentEventTable.shipment_id == shipment_id)
    rows = session.exec(stmt).all()
    return [row.to_schema() for row in rows]


@router.get("/api/tickets", response_model=List[CoordinationTicket])
def list_tickets(
    shipment_id: Optional[str] = Query(default=None),
    session: Session = Depends(get_session),
) -> List[CoordinationTicket]:
    stmt = select(CoordinationTicketTable).order_by(CoordinationTicketTable.created_at.desc())
    if shipment_id:
        stmt = stmt.where(CoordinationTicketTable.shipment_id == shipment_id)
    rows = session.exec(stmt).all()
    return [row.to_schema() for row in rows]


@router.get("/api/telemetry/summary")
def telemetry_summary(session: Session = Depends(get_session)) -> Dict[str, Any]:
    rows = session.exec(select(AgentEventTable)).all()
    events = [row.to_schema() for row in rows]
    total_events = len(events)
    if total_events == 0:
        return {"total_events": 0, "deterministic_pct": 100.0, "total_cost_usd": 0.0}

    deterministic_count = sum(
        1 for evt in events if evt.telemetry.execution_mode == ExecutionMode.DETERMINISTIC
    )
    total_cost = round(sum(evt.telemetry.estimated_cost_usd for evt in events), 6)
    deterministic_pct = round((deterministic_count / total_events) * 100.0, 2)

    return {
        "total_events": total_events,
        "deterministic_pct": deterministic_pct,
        "total_cost_usd": total_cost,
    }
