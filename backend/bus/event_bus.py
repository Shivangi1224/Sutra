"""Typed Agent-to-Agent Event Bus, Coordination Tickets, and Cost Telemetry."""

from collections import defaultdict
from typing import Callable, Dict, List, Optional
from uuid import uuid4

from backend.schemas.agent_bus import AgentEvent, CoordinationTicket, CostTelemetry
from backend.schemas.common import ExecutionMode, TicketSeverity, TicketStatus

EventHandler = Callable[[AgentEvent], None]

# Reference baseline cost if every event used a reasoning LLM (~$0.015/call)
BASELINE_ALL_LLM_COST_PER_EVENT = 0.015


class AgentEventBus:
    """In-process typed event bus for auditable agent-to-agent handoffs."""

    def __init__(self) -> None:
        self._events: List[AgentEvent] = []
        self._tickets: List[CoordinationTicket] = []
        self._subscribers: Dict[str, List[EventHandler]] = defaultdict(list)

    def subscribe(self, target_agent: str, handler: EventHandler) -> None:
        """Register a handler for events addressed to `target_agent`."""
        self._subscribers[target_agent].append(handler)

    def emit_event(
        self,
        *,
        event_type: str,
        source_agent: str,
        target_agent: str,
        shipment_id: str,
        payload: dict,
        telemetry: CostTelemetry,
    ) -> AgentEvent:
        """Record an AgentEvent and synchronously notify subscribed target agents."""
        event = AgentEvent(
            event_id=f"EVT-{uuid4().hex[:8].upper()}",
            event_type=event_type,
            source_agent=source_agent,
            target_agent=target_agent,
            shipment_id=shipment_id,
            payload=payload,
            telemetry=telemetry,
        )
        self._events.append(event)
        for handler in self._subscribers.get(target_agent, []):
            handler(event)
        return event

    def create_ticket(
        self,
        *,
        shipment_id: str,
        title: str,
        description: str,
        created_by_agent: str,
        assigned_to_agent: str,
        severity: TicketSeverity,
        telemetry: CostTelemetry,
    ) -> CoordinationTicket:
        """Create an auditable CoordinationTicket when an exception or handoff occurs."""
        ticket = CoordinationTicket(
            ticket_id=f"TKT-{uuid4().hex[:8].upper()}",
            shipment_id=shipment_id,
            title=title,
            description=description,
            created_by_agent=created_by_agent,
            assigned_to_agent=assigned_to_agent,
            severity=severity,
            status=TicketStatus.OPEN,
            telemetry=telemetry,
        )
        self._tickets.append(ticket)
        return ticket

    def resolve_ticket(self, ticket_id: str, resolution_note: str) -> Optional[CoordinationTicket]:
        """Mark an existing CoordinationTicket as resolved."""
        for ticket in self._tickets:
            if ticket.ticket_id == ticket_id:
                ticket.status = TicketStatus.RESOLVED
                ticket.resolution_note = resolution_note
                return ticket
        return None

    def get_events(self, shipment_id: Optional[str] = None) -> List[AgentEvent]:
        if shipment_id is None:
            return list(self._events)
        return [e for e in self._events if e.shipment_id == shipment_id]

    def get_tickets(self, shipment_id: Optional[str] = None) -> List[CoordinationTicket]:
        if shipment_id is None:
            return list(self._tickets)
        return [t for t in self._tickets if t.shipment_id == shipment_id]

    def telemetry_summary(self) -> dict:
        """Summarize deterministic $0 execution ratio and total LLM spend."""
        total = len(self._events)
        if total == 0:
            return {
                "total_events": 0,
                "deterministic_events": 0,
                "llm_fast_events": 0,
                "llm_reasoning_events": 0,
                "deterministic_pct": 100.0,
                "total_tokens": 0,
                "total_cost_usd": 0.0,
                "estimated_savings_usd": 0.0,
            }

        det = sum(1 for e in self._events if e.telemetry.execution_mode == ExecutionMode.DETERMINISTIC)
        fast = sum(1 for e in self._events if e.telemetry.execution_mode == ExecutionMode.LLM_FAST)
        reas = sum(1 for e in self._events if e.telemetry.execution_mode == ExecutionMode.LLM_REASONING)
        tokens = sum(e.telemetry.tokens_in + e.telemetry.tokens_out for e in self._events)
        cost = round(sum(e.telemetry.estimated_cost_usd for e in self._events), 6)
        baseline = round(total * BASELINE_ALL_LLM_COST_PER_EVENT, 6)

        return {
            "total_events": total,
            "deterministic_events": det,
            "llm_fast_events": fast,
            "llm_reasoning_events": reas,
            "deterministic_pct": round((det / total) * 100.0, 2),
            "total_tokens": tokens,
            "total_cost_usd": cost,
            "estimated_savings_usd": round(max(0.0, baseline - cost), 6),
        }

    def clear(self) -> None:
        self._events.clear()
        self._tickets.clear()


default_bus = AgentEventBus()
