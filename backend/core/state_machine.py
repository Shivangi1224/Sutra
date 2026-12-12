"""Deterministic Shipment Finite State Machine & Document Gate Rules."""

from typing import Iterable, Set, Tuple
from backend.schemas.common import ShipmentStatus


class StateTransitionError(ValueError):
    """Raised when a shipment milestone transition violates deterministic rules."""


ALLOWED_TRANSITIONS: dict[ShipmentStatus, Set[ShipmentStatus]] = {
    ShipmentStatus.RFQ_SENT: {ShipmentStatus.QUOTE_ACCEPTED},
    ShipmentStatus.QUOTE_ACCEPTED: {ShipmentStatus.BOOKED},
    ShipmentStatus.BOOKED: {ShipmentStatus.CARTING, ShipmentStatus.CUSTOMS_FILED},
    ShipmentStatus.CARTING: {ShipmentStatus.CUSTOMS_FILED},
    ShipmentStatus.CUSTOMS_FILED: {ShipmentStatus.LEO_GRANTED},
    ShipmentStatus.LEO_GRANTED: {ShipmentStatus.GATE_IN},
    ShipmentStatus.GATE_IN: {ShipmentStatus.VESSEL_SAILED},
    ShipmentStatus.VESSEL_SAILED: {ShipmentStatus.DELIVERED},
    ShipmentStatus.DELIVERED: set(),
}

REQUIRED_DOCS_FOR_TRANSITION: dict[ShipmentStatus, Set[str]] = {
    ShipmentStatus.CUSTOMS_FILED: {"commercial_invoice", "packing_list"},
    ShipmentStatus.LEO_GRANTED: {"shipping_bill"},
    ShipmentStatus.VESSEL_SAILED: {"bill_of_lading"},
}


def validate_transition(
    current: ShipmentStatus,
    target: ShipmentStatus,
    available_docs: Iterable[str] = (),
) -> Tuple[bool, str]:
    """Validate whether transitioning `current` -> `target` is allowed by FSM and docs."""
    if current == target:
        return False, f"Shipment is already in state {current.value}"

    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if target not in allowed:
        return (
            False,
            f"Illegal transition {current.value} -> {target.value}. "
            f"Allowed next states: {[s.value for s in allowed]}",
        )

    docs_set = {d.strip().lower() for d in available_docs}
    required = REQUIRED_DOCS_FOR_TRANSITION.get(target, set())
    missing = sorted(required - docs_set)
    if missing:
        return (
            False,
            f"Missing mandatory documents for {target.value}: {missing}",
        )

    return True, "Transition validated deterministically"
