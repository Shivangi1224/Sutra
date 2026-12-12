"""Shared helpers for generating IDs and recording AgentEvents and CoordinationTickets."""

from uuid import uuid4
from sqlmodel import Session

from backend.db.models import AgentEventTable, CoordinationTicketTable
from backend.schemas.agent_bus import AgentEvent, CoordinationTicket, CostTelemetry
from backend.schemas.common import ExecutionMode, TicketSeverity, TicketStatus


def make_id(prefix: str) -> str:
    """Generate a short readable unique identifier with the given prefix."""
    return f"{prefix}-{uuid4().hex[:8].upper()}"


def record_event(
    session: Session,
    *,
    event_type: str,
    source_agent: str,
    target_agent: str,
    shipment_id: str,
    payload: dict,
    telemetry: CostTelemetry | None = None,
) -> AgentEvent:
    """Create and persist an AgentEvent in the database."""
    event = AgentEvent(
        event_id=make_id("EVT"),
        event_type=event_type,
        source_agent=source_agent,
        target_agent=target_agent,
        shipment_id=shipment_id,
        payload=payload,
        telemetry=telemetry
        or CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            model_name="none",
            tokens_in=0,
            tokens_out=0,
            estimated_cost_usd=0.0,
            rule_hit=event_type.lower(),
        ),
    )
    session.add(AgentEventTable.from_schema(event))
    return event


def record_ticket(
    session: Session,
    *,
    shipment_id: str,
    title: str,
    description: str,
    created_by_agent: str,
    assigned_to_agent: str,
    severity: TicketSeverity = TicketSeverity.WARNING,
    rule_hit: str = "deterministic_guardrail",
) -> CoordinationTicket:
    """Create and persist a CoordinationTicket in the database."""
    ticket = CoordinationTicket(
        ticket_id=make_id("TKT"),
        shipment_id=shipment_id,
        title=title,
        description=description,
        created_by_agent=created_by_agent,
        assigned_to_agent=assigned_to_agent,
        severity=severity,
        status=TicketStatus.OPEN,
        telemetry=CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            model_name="none",
            tokens_in=0,
            tokens_out=0,
            estimated_cost_usd=0.0,
            rule_hit=rule_hit,
        ),
    )
    session.add(CoordinationTicketTable.from_schema(ticket))
    return ticket
