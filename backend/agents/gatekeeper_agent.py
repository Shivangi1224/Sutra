"""Code-first Document Gatekeeper Agent for cross-document math & HS validation."""

from typing import List, Optional, Tuple

from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import CoordinationTicket, CostTelemetry
from backend.schemas.common import ExecutionMode, TicketSeverity
from backend.schemas.shipment import DocumentCheckRequest, ShipmentRecord


class DocumentGatekeeperAgent:
    """Validates Commercial Invoice, Packing List & Shipping Bill invariants deterministically."""

    AGENT_NAME = "DocumentGatekeeperAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def verify_document(
        self,
        shipment: ShipmentRecord,
        doc: DocumentCheckRequest,
    ) -> Tuple[bool, List[str], Optional[CoordinationTicket]]:
        """Check weights, cartons, HS codes, and invoice totals in pure Python."""
        discrepancies: List[str] = []
        telemetry = CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            rule_hit="doc_cross_check_invariants",
        )

        if doc.gross_weight_kg < doc.net_weight_kg:
            discrepancies.append(
                f"Gross weight ({doc.gross_weight_kg} kg) < Net weight ({doc.net_weight_kg} kg)"
            )

        expected_cartons = sum(i.cartons for i in shipment.items)
        if doc.total_cartons != expected_cartons:
            discrepancies.append(
                f"Carton mismatch: document has {doc.total_cartons}, shipment has {expected_cartons}"
            )

        expected_net = round(sum(i.net_weight_kg for i in shipment.items), 2)
        if abs(doc.net_weight_kg - expected_net) > 0.5:
            discrepancies.append(
                f"Net weight mismatch: document has {doc.net_weight_kg} kg, shipment has {expected_net} kg"
            )

        if abs(doc.invoice_total - shipment.invoice_total) > 0.10:
            discrepancies.append(
                f"Invoice total mismatch: document has {doc.invoice_total}, shipment has {shipment.invoice_total}"
            )

        expected_hs = {i.hs_code for i in shipment.items}
        doc_hs = {h.replace(".", "").strip() for h in doc.hs_codes}
        if doc_hs != expected_hs:
            discrepancies.append(
                f"HS code mismatch: document has {sorted(doc_hs)}, shipment has {sorted(expected_hs)}"
            )

        if discrepancies:
            ticket = self.bus.create_ticket(
                shipment_id=shipment.shipment_id,
                title=f"Document discrepancy in {doc.doc_type}",
                description="; ".join(discrepancies),
                created_by_agent=self.AGENT_NAME,
                assigned_to_agent="MilestoneCoordinatorAgent",
                severity=TicketSeverity.BLOCKING,
                telemetry=telemetry,
            )
            self.bus.emit_event(
                event_type="DOCUMENT_DISCREPANCY",
                source_agent=self.AGENT_NAME,
                target_agent="MilestoneCoordinatorAgent",
                shipment_id=shipment.shipment_id,
                payload={"doc_type": doc.doc_type, "discrepancies": discrepancies},
                telemetry=telemetry,
            )
            return False, discrepancies, ticket

        doc_key = doc.doc_type.strip().lower()
        if doc_key not in shipment.available_docs:
            shipment.available_docs.append(doc_key)

        self.bus.emit_event(
            event_type="DOCUMENT_VERIFIED",
            source_agent=self.AGENT_NAME,
            target_agent="MilestoneCoordinatorAgent",
            shipment_id=shipment.shipment_id,
            payload={"doc_type": doc_key},
            telemetry=telemetry,
        )
        return True, [], None
