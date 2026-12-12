"""Strict RBAC Role Lenses (`projectPassport`), Transport Extract, Baton Chairs & Reverse Cut-Off Clock."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from backend.data.trade_reference import UN_LOCODES
from backend.schemas.common import BatonStatus, ConflictStatus, Incoterm, LensRole, ShipmentStatus
from backend.schemas.shipment import ShipmentRecord
from backend.schemas.sutra import (
    BatonChair,
    DocumentSightReceipt,
    QuantityConflict,
    ReverseClockStep,
    TransportExtract,
)

# Roles strictly forbidden from viewing commercial pricing fields
PRICE_HIDDEN_ROLES = {
    LensRole.TRANSPORTER,
    LensRole.WAREHOUSE,
    LensRole.BUYER_GUEST,
}

# Indian Standard Time offset (UTC+05:30)
IST = timezone(timedelta(hours=5, minutes=30))

# Sample Indian port/CFS holiday calendar (MM-DD) for buffer notes
INDIAN_HOLIDAY_NOTES: Dict[str, str] = {
    "01-26": "Republic Day (CFS/Customs limited ops)",
    "08-15": "Independence Day (Port holiday buffer)",
    "10-02": "Gandhi Jayanti (Customs closed)",
    "12-25": "Christmas Day (Reduced berth staffing)",
}

# Incoterm -> exporter-owned chair roles
EXPORTER_OWNED_ROLES: Dict[Incoterm, set[LensRole]] = {
    Incoterm.EXW: set(),
    Incoterm.FCA: {LensRole.TRANSPORTER, LensRole.CUSTOMS_BROKER},
    Incoterm.FAS: {LensRole.TRANSPORTER, LensRole.CUSTOMS_BROKER, LensRole.WAREHOUSE},
    Incoterm.FOB: {LensRole.TRANSPORTER, LensRole.CUSTOMS_BROKER, LensRole.WAREHOUSE},
    Incoterm.CFR: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.CIF: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.CPT: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.CIP: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.DAP: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.DPU: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
    Incoterm.DDP: {
        LensRole.TRANSPORTER,
        LensRole.CUSTOMS_BROKER,
        LensRole.WAREHOUSE,
        LensRole.FREIGHT_FORWARDER,
    },
}


def build_transport_extract(shipment: ShipmentRecord) -> TransportExtract:
    """Mint a strictly price-free Transport Extract for drivers/transporters."""
    origin_info = UN_LOCODES.get(shipment.origin_locode, {})
    dest_info = UN_LOCODES.get(shipment.destination_locode, {})
    total_cartons = sum(item.cartons for item in shipment.items)
    total_gross = round(sum(item.gross_weight_kg for item in shipment.items), 2)
    origin_name = origin_info.get("name", shipment.origin_locode)
    dest_name = dest_info.get("name", shipment.destination_locode)

    return TransportExtract(
        shipment_id=shipment.shipment_id,
        shipper_name=shipment.exporter_name,
        pickup_address=f"{shipment.exporter_name} Dispatch Bay -> {origin_name} ({shipment.origin_locode})",
        delivery_address=f"CFS / Terminal Gate — {origin_name} (Final POD: {dest_name})",
        total_packages=total_cartons,
        gross_weight_kg=total_gross,
        ready_at=datetime.now(IST) + timedelta(hours=4),
        handling_notes=(
            f"Container: {shipment.container_type}. Verify carton seal & count ({total_cartons} cartons). "
            "Commercial pricing omitted per RBAC policy."
        ),
    )


def build_baton_chairs(shipment: ShipmentRecord) -> List[BatonChair]:
    """Build Two-Key Baton chairs based on Incoterm responsibility & assigned LSPs."""
    owned = EXPORTER_OWNED_ROLES.get(shipment.incoterm, set())
    role_key_map = {
        LensRole.TRANSPORTER: "transporter",
        LensRole.WAREHOUSE: "warehouse",
        LensRole.CUSTOMS_BROKER: "customs_broker",
        LensRole.FREIGHT_FORWARDER: "freight_forwarder",
    }
    chairs: List[BatonChair] = []
    for role, key in role_key_map.items():
        assigned_id = shipment.assigned_lsps.get(key)
        required = role in owned or assigned_id is not None
        status = BatonStatus.ACCEPTED if assigned_id else BatonStatus.EMPTY
        chairs.append(
            BatonChair(
                role=role,
                required=required,
                assigned_org_id=assigned_id,
                assigned_person_name=None,
                status=status,
            )
        )
    return chairs


def project_passport(
    shipment: ShipmentRecord,
    role: LensRole,
    *,
    baton_chairs: Optional[List[BatonChair]] = None,
    docs: Optional[List[DocumentSightReceipt]] = None,
    conflicts: Optional[List[QuantityConflict]] = None,
) -> Dict[str, Any]:
    """Server-side RBAC field projection of the canonical Cargo Passport (`projectPassport`)."""
    hide_prices = role in PRICE_HIDDEN_ROLES

    projected_items: List[Dict[str, Any]] = []
    for item in shipment.items:
        base_item: Dict[str, Any] = {
            "description": item.description,
            "hs_code": item.hs_code,
            "quantity": item.quantity,
            "cartons": item.cartons,
            "net_weight_kg": item.net_weight_kg,
            "gross_weight_kg": item.gross_weight_kg,
        }
        if not hide_prices:
            base_item["unit_price"] = item.unit_price
            base_item["line_total"] = item.line_total
        projected_items.append(base_item)

    projected_docs = [
        d.model_dump(mode="json")
        for d in (docs or [])
        if role in (LensRole.ADMIN, LensRole.EXPORTER) or role in d.shared_with_roles
    ]

    active_conflicts = [
        c.model_dump(mode="json")
        for c in (conflicts or [])
        if (role in (LensRole.ADMIN, LensRole.EXPORTER, LensRole.FREIGHT_FORWARDER))
        or c.status == ConflictStatus.OPEN
    ]

    passport: Dict[str, Any] = {
        "shipment_id": shipment.shipment_id,
        "lens_role": role.value,
        "pricing_redacted": hide_prices,
        "exporter_name": shipment.exporter_name,
        "origin_locode": shipment.origin_locode,
        "destination_locode": shipment.destination_locode,
        "incoterm": shipment.incoterm.value,
        "container_type": shipment.container_type,
        "status": shipment.status.value,
        "total_cartons": sum(i.cartons for i in shipment.items),
        "total_net_weight_kg": round(sum(i.net_weight_kg for i in shipment.items), 2),
        "total_gross_weight_kg": round(sum(i.gross_weight_kg for i in shipment.items), 2),
        "items": projected_items,
        "available_docs": (
            list(shipment.available_docs)
            if not hide_prices
            else [d for d in shipment.available_docs if d != "commercial_invoice"]
        ),
        "assigned_lsps": dict(shipment.assigned_lsps),
        "baton_chairs": [c.model_dump(mode="json") for c in (baton_chairs or build_baton_chairs(shipment))],
        "sight_receipts": projected_docs,
        "conflicts": active_conflicts,
    }

    if not hide_prices:
        passport["currency"] = shipment.currency.value
        passport["invoice_total"] = shipment.invoice_total

    if role == LensRole.TRANSPORTER:
        passport["transport_extract"] = build_transport_extract(shipment).model_dump(mode="json")

    return passport


def build_reverse_clock(
    shipment: ShipmentRecord,
    vessel_cutoff_ist: Optional[datetime] = None,
) -> List[ReverseClockStep]:
    """Compute backward IST schedule from port cutoff with weekend/holiday/CFS buffers."""
    if vessel_cutoff_ist is None:
        now_ist = datetime.now(IST)
        vessel_cutoff_ist = (now_ist + timedelta(days=5)).replace(hour=18, minute=0, second=0, microsecond=0)

    # Order of steps backwards from port gate-in cutoff
    step_defs = [
        ("Port Gate-In Cutoff", 0, 2.0, ShipmentStatus.GATE_IN),
        ("LEO (Let Export Order)", 14, 4.0, ShipmentStatus.LEO_GRANTED),
        ("Customs Shipping Bill Filing", 28, 6.0, ShipmentStatus.CUSTOMS_FILED),
        ("CFS Carting & Stuffing", 44, 6.0, ShipmentStatus.CARTING),
        ("Factory Dispatch & Pickup", 56, 4.0, ShipmentStatus.BOOKED),
    ]

    fsm_order = list(ShipmentStatus)
    current_idx = fsm_order.index(shipment.status)

    steps: List[ReverseClockStep] = []
    for name, hours_before, buffer_h, status_enum in step_defs:
        deadline = vessel_cutoff_ist - timedelta(hours=hours_before)
        holiday_note: Optional[str] = None
        mm_dd = deadline.strftime("%m-%d")
        if mm_dd in INDIAN_HOLIDAY_NOTES:
            holiday_note = INDIAN_HOLIDAY_NOTES[mm_dd]
            buffer_h += 12.0
        elif deadline.weekday() == 6:  # Sunday
            holiday_note = "Sunday CFS reduced shift — +6h buffer applied"
            buffer_h += 6.0

        step_idx = fsm_order.index(status_enum)
        if current_idx >= step_idx:
            step_status = "completed"
        elif current_idx == step_idx - 1:
            step_status = "active"
        else:
            step_status = "pending"

        steps.append(
            ReverseClockStep(
                step_name=name,
                deadline_ist=deadline,
                buffer_hours=buffer_h,
                status=step_status,
                slip_hours=0.0,
                holiday_note=holiday_note,
            )
        )

    steps.reverse()
    return steps
