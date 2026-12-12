"""Contract and invariant test suite owned by Orchestrator (@mihirkamat03)."""

import sys
import unittest
from pathlib import Path
from pydantic import ValidationError

ROOT_DIR = str(Path(__file__).resolve().parents[1])
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.core.state_machine import validate_transition
from backend.schemas import (
    CargoItem,
    GuestTallyUpdate,
    Incoterm,
    ShipmentCreate,
    ShipmentStatus,
    TransportExtract,
)


class ContractInvariantTests(unittest.TestCase):
    def test_shipment_math_and_locode_invariants(self) -> None:
        shipment = ShipmentCreate(
            exporter_name="ABC Textiles",
            origin_locode="INNSA",
            destination_locode="AEJEA",
            incoterm=Incoterm.FOB,
            container_type="20GP",
            items=[
                CargoItem(
                    description="1000 Cotton T-Shirts",
                    hs_code="61091000",
                    quantity=1000,
                    cartons=20,
                    net_weight_kg=230.0,
                    gross_weight_kg=250.0,
                    unit_price=5.5,
                    line_total=5500.0,
                )
            ],
            invoice_total=5500.0,
        )
        self.assertEqual(shipment.origin_locode, "INNSA")
        self.assertEqual(shipment.items[0].hs_code, "61091000")

    def test_rejects_bad_weight_and_mismatched_invoice_total(self) -> None:
        with self.assertRaises(ValidationError):
            CargoItem(
                description="Cotton T-Shirts",
                hs_code="61091000",
                quantity=10,
                cartons=1,
                net_weight_kg=30.0,
                gross_weight_kg=20.0,
                unit_price=10.0,
                line_total=100.0,
            )

        with self.assertRaises(ValidationError):
            ShipmentCreate(
                exporter_name="ABC Textiles",
                origin_locode="INNSA",
                destination_locode="AEJEA",
                incoterm=Incoterm.FOB,
                container_type="20GP",
                items=[
                    CargoItem(
                        description="Cotton T-Shirts",
                        hs_code="61091000",
                        quantity=10,
                        cartons=1,
                        net_weight_kg=10.0,
                        gross_weight_kg=12.0,
                        unit_price=10.0,
                        line_total=100.0,
                    )
                ],
                invoice_total=999.0,
            )

    def test_state_machine_blocks_illegal_sailing_before_leo(self) -> None:
        ok, msg = validate_transition(
            ShipmentStatus.CUSTOMS_FILED,
            ShipmentStatus.VESSEL_SAILED,
            available_docs={"commercial_invoice", "packing_list", "shipping_bill", "bill_of_lading"},
        )
        self.assertFalse(ok)
        self.assertIn("Illegal transition", msg)

    def test_state_machine_blocks_missing_docs(self) -> None:
        ok, msg = validate_transition(
            ShipmentStatus.BOOKED,
            ShipmentStatus.CUSTOMS_FILED,
            available_docs={"commercial_invoice"},
        )
        self.assertFalse(ok)
        self.assertIn("packing_list", msg)

    def test_transport_extract_omits_commercial_pricing(self) -> None:
        extract = TransportExtract(
            shipment_id="SHP-1001",
            shipper_name="ABC Textiles",
            pickup_address="Bhosari MIDC, Pune",
            delivery_address="SafeStore CFS, Nhava Sheva",
            total_packages=20,
            gross_weight_kg=250.0,
        )
        dumped = extract.model_dump()
        for forbidden in ("invoice_total", "unit_price", "line_total", "currency"):
            self.assertNotIn(forbidden, dumped)

    def test_guest_tally_condition_validation(self) -> None:
        tally = GuestTallyUpdate(vehicle_no="MH04-AB-1234", package_count=20, condition="good")
        self.assertEqual(tally.package_count, 20)
        with self.assertRaises(ValidationError):
            GuestTallyUpdate(package_count=18, condition="broken")


if __name__ == "__main__":
    unittest.main()
