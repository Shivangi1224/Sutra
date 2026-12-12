"""Code-first Milestone Coordinator Agent enforcing strict FSM transitions."""

from typing import Optional, Tuple

from backend.bus.event_bus import AgentEventBus, default_bus
from backend.core.state_machine import validate_transition
from backend.schemas.agent_bus import CoordinationTicket, CostTelemetry
from backend.schemas.common import ExecutionMode, TicketSeverity
from backend.schemas.shipment import MilestoneUpdateRequest, ShipmentRecord


class MilestoneCoordinatorAgent:
    """Enforces Shipment FSM rules and coordinates partner handoffs via Event Bus."""

    AGENT_NAME = "MilestoneCoordinatorAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def apply_milestone(
        self,
        shipment: ShipmentRecord,
        update: MilestoneUpdateRequest,
    ) -> Tuple[bool, str, Optional[CoordinationTicket]]:
        """Validate transition via deterministic FSM; emit ticket if blocked."""
        telemetry = CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            rule_hit="shipment_fsm_gate",
        )
        merged_docs = set(shipment.available_docs) | {
            d.strip().lower() for d in update.document_refs
        }

        ok, reason = validate_transition(
            current=shipment.status,
            target=update.target_status,
            available_docs=merged_docs,
        )

        if not ok:
            ticket = self.bus.create_ticket(
                shipment_id=shipment.shipment_id,
                title=f"Blocked transition -> {update.target_status.value}",
                description=reason,
                created_by_agent=self.AGENT_NAME,
                assigned_to_agent="DocumentGatekeeperAgent",
                severity=TicketSeverity.BLOCKING,
                telemetry=telemetry,
            )
            self.bus.emit_event(
                event_type="MILESTONE_BLOCKED",
                source_agent=self.AGENT_NAME,
                target_agent="DocumentGatekeeperAgent",
                shipment_id=shipment.shipment_id,
                payload={"reason": reason, "ticket_id": ticket.ticket_id},
                telemetry=telemetry,
            )
            return False, reason, ticket

        previous = shipment.status
        shipment.status = update.target_status
        shipment.available_docs = sorted(merged_docs)

        self.bus.emit_event(
            event_type="MILESTONE_UPDATED",
            source_agent=self.AGENT_NAME,
            target_agent="LogiSysAdapter",
            shipment_id=shipment.shipment_id,
            payload={
                "from_status": previous.value,
                "to_status": shipment.status.value,
                "actor_role": update.actor_role.value,
                "channel": update.source_channel.value,
            },
            telemetry=telemetry,
        )
        return True, reason, None
