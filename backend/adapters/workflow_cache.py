"""Per-company Workflow-Bender mapping store so learned formats execute at $0 cost."""

from typing import Any, Dict, Optional, Tuple

from backend.schemas.agent_bus import CompanyWorkflowMapping
from backend.schemas.common import ChannelType, ShipmentStatus


class WorkflowMappingStore:
    """Stores and applies company-specific header and milestone alias mappings."""

    def __init__(self) -> None:
        self._mappings: Dict[Tuple[str, ChannelType], CompanyWorkflowMapping] = {}
        self._seed_defaults()

    def _seed_defaults(self) -> None:
        # Realistic Indian Freight Forwarder (Logi-Sys CSV/Email)
        self.save_mapping(
            CompanyWorkflowMapping(
                company_id="LSP-FWD-MUM-01",
                company_name="Seaways Global Logistics Pvt Ltd",
                channel=ChannelType.LOGISYS_CSV,
                header_map={
                    "Job No": "shipment_id",
                    "POL": "origin_locode",
                    "POD": "destination_locode",
                    "Ocean Frt": "freight_amount",
                    "Local Chgs": "local_charges",
                    "Curr": "original_currency",
                    "Transit": "transit_days",
                },
                milestone_aliases={
                    "bkg conf": ShipmentStatus.BOOKED.value,
                    "sob": ShipmentStatus.VESSEL_SAILED.value,
                    "vessel departed": ShipmentStatus.VESSEL_SAILED.value,
                },
                hit_count=14,
            )
        )
        # Realistic JNPT CHA WhatsApp shorthand
        self.save_mapping(
            CompanyWorkflowMapping(
                company_id="LSP-CHA-INNSA-01",
                company_name="Apex Customs & Clearance (JNPT)",
                channel=ChannelType.WHATSAPP,
                header_map={},
                milestone_aliases={
                    "sb filed": ShipmentStatus.CUSTOMS_FILED.value,
                    "shipping bill filed": ShipmentStatus.CUSTOMS_FILED.value,
                    "leo": ShipmentStatus.LEO_GRANTED.value,
                    "leo granted": ShipmentStatus.LEO_GRANTED.value,
                    "let export": ShipmentStatus.LEO_GRANTED.value,
                    "stuffed": ShipmentStatus.CARTING.value,
                    "gate in": ShipmentStatus.GATE_IN.value,
                    "gated in": ShipmentStatus.GATE_IN.value,
                },
                hit_count=29,
            )
        )

    def get_mapping(self, company_id: str, channel: ChannelType) -> Optional[CompanyWorkflowMapping]:
        return self._mappings.get((company_id, channel))

    def save_mapping(self, mapping: CompanyWorkflowMapping) -> CompanyWorkflowMapping:
        self._mappings[(mapping.company_id, mapping.channel)] = mapping
        return mapping

    def apply_header_map(
        self, company_id: str, channel: ChannelType, row: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        """Deterministically map a partner's custom dict/CSV keys to canonical fields."""
        mapping = self.get_mapping(company_id, channel)
        if not mapping or not mapping.header_map:
            return None

        mapped: Dict[str, Any] = {}
        for raw_key, canonical_key in mapping.header_map.items():
            if raw_key in row:
                mapped[canonical_key] = row[raw_key]

        if not mapped:
            return None

        mapping.hit_count += 1
        return mapped

    def resolve_milestone_alias(
        self, company_id: str, channel: ChannelType, text: str
    ) -> Optional[ShipmentStatus]:
        """Match known company-specific shorthand to a canonical ShipmentStatus."""
        mapping = self.get_mapping(company_id, channel)
        if not mapping:
            return None
        lowered = text.lower()
        # Match longest alias first so "leo granted" beats "leo"
        for alias, status_str in sorted(
            mapping.milestone_aliases.items(), key=lambda kv: len(kv[0]), reverse=True
        ):
            if alias in lowered:
                mapping.hit_count += 1
                return ShipmentStatus(status_str)
        return None


default_workflow_store = WorkflowMappingStore()
