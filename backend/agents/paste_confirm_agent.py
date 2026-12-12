"""WhatsApp Hinglish Paste-to-Confirm Agent (always requires human confirmation)."""

import re
from typing import Any, Dict, List, Tuple

from backend.agents.llm_client import LLMUnavailableError, call_fast_llm_json, get_last_model_used
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import CostTelemetry
from backend.schemas.common import ExecutionMode, ShipmentStatus
from backend.schemas.sutra import PasteConfirmProposal

SHIPMENT_RE = re.compile(r"\b(SHP-\d{3,6}(?:-\d{1,4})?)\b", re.IGNORECASE)
VEHICLE_RE = re.compile(r"\b([A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,2}[-\s]?\d{4})\b", re.IGNORECASE)
CARTONS_RE = re.compile(r"(\d+)\s*(?:cartons?|ctns?|boxes|box|peti|dibba|pkgs?|packages?)\b", re.IGNORECASE)
WEIGHT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:kgs?|kilograms?)\b", re.IGNORECASE)
RATE_RE = re.compile(r"(USD|INR|EUR|RS\.?|₹)\s*([\d,]+(?:\.\d+)?)", re.IGNORECASE)

HINGLISH_STATUS_MAP: List[Tuple[str, ShipmentStatus]] = [
    ("leo", ShipmentStatus.LEO_GRANTED),
    ("let export", ShipmentStatus.LEO_GRANTED),
    ("sb filed", ShipmentStatus.CUSTOMS_FILED),
    ("gate in", ShipmentStatus.GATE_IN),
    ("port pahunch", ShipmentStatus.GATE_IN),
    ("port reached", ShipmentStatus.GATE_IN),
    ("sailed", ShipmentStatus.VESSEL_SAILED),
    ("vessel nikal", ShipmentStatus.VESSEL_SAILED),
    ("stuffed", ShipmentStatus.CARTING),
    ("maal load", ShipmentStatus.CARTING),
    ("loading ho gaya", ShipmentStatus.CARTING),
    ("delivered", ShipmentStatus.DELIVERED),
]


class PasteConfirmAgent:
    """Converts messy Hinglish/WhatsApp text into confirmable structured chips."""

    AGENT_NAME = "PasteConfirmAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def propose(self, raw_text: str) -> Tuple[PasteConfirmProposal, CostTelemetry]:
        """Extract fields deterministically first ($0.000); use Ollama only if sparse."""
        proposed: Dict[str, Any] = {}
        low_confidence: List[str] = []

        if m := SHIPMENT_RE.search(raw_text):
            proposed["shipment_id"] = m.group(1).upper()
        if m := VEHICLE_RE.search(raw_text):
            proposed["vehicle_no"] = re.sub(r"\s+", "", m.group(1).upper())
        if m := CARTONS_RE.search(raw_text):
            proposed["package_count"] = int(m.group(1))
        if m := WEIGHT_RE.search(raw_text):
            proposed["gross_weight_kg"] = float(m.group(1))
        if m := RATE_RE.search(raw_text):
            curr = m.group(1).upper().replace(".", "")
            if curr in {"RS", "₹"}:
                curr = "INR"
            proposed["currency"] = curr
            proposed["quoted_amount"] = float(m.group(2).replace(",", ""))

        lowered = raw_text.lower()
        for phrase, status in HINGLISH_STATUS_MAP:
            if phrase in lowered:
                proposed["target_status"] = status.value
                break

        telemetry = CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            rule_hit="hinglish_regex_extractor",
        )

        # Fallback to local Ollama qwen2.5:7b only if deterministic code found < 2 fields
        if len(proposed) < 2:
            prompt = (
                "Extract export logistics fields from Hinglish/WhatsApp text as JSON. "
                "Use null (never 'N/A' or 0) for missing fields. Keys: "
                "shipment_id, vehicle_no, package_count (int or null), gross_weight_kg (float or null), "
                "target_status (one of CARTING, CUSTOMS_FILED, LEO_GRANTED, GATE_IN, VESSEL_SAILED, DELIVERED, or null), "
                "currency (INR|USD|EUR|AED or null), quoted_amount (float or null), notes (short English summary)."
            )
            valid_statuses = {s.value for s in ShipmentStatus}
            try:
                ai_data, tin, tout, cost = call_fast_llm_json(prompt, raw_text)
                for k, v in ai_data.items():
                    if k in proposed or v is None:
                        continue
                    if isinstance(v, str) and v.strip().upper() in {"", "N/A", "NA", "NONE", "NULL", "UNKNOWN"}:
                        continue
                    if isinstance(v, (int, float)) and v <= 0:
                        continue
                    if k == "target_status":
                        upper_s = str(v).strip().upper()
                        if upper_s not in valid_statuses:
                            continue
                        v = upper_s
                    proposed[k] = v
                    low_confidence.append(k)
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.LLM_FAST,
                    model_name=get_last_model_used(),
                    tokens_in=tin,
                    tokens_out=tout,
                    estimated_cost_usd=cost,
                    rule_hit="ollama_hinglish_fallback",
                )
            except LLMUnavailableError:
                low_confidence.append("manual_review_needed")

        if "shipment_id" not in proposed:
            low_confidence.append("shipment_id")

        proposal = PasteConfirmProposal(
            raw_text=raw_text,
            proposed_fields=proposed,
            low_confidence_fields=sorted(set(low_confidence)),
            requires_human_confirmation=True,
        )

        self.bus.emit_event(
            event_type="PASTE_CONFIRM_PROPOSED",
            source_agent=self.AGENT_NAME,
            target_agent="ExporterWorkspace",
            shipment_id=str(proposed.get("shipment_id", "UNKNOWN")),
            payload={"proposed_fields": proposed, "low_confidence": proposal.low_confidence_fields},
            telemetry=telemetry,
        )
        return proposal, telemetry
