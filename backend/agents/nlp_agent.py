"""NLP Intent-to-JSON + Why-Matched Explainer Agent (deterministic first, Ollama fallback)."""

import re
from typing import Dict, List, Optional, Tuple

from backend.agents.llm_client import LLMUnavailableError, call_fast_llm_json, get_last_model_used
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import CostTelemetry
from backend.schemas.common import ExecutionMode, ServiceCategory
from backend.schemas.lsp import PartnerMatchResult, RFQDispatchRequest

PORT_ALIASES: Dict[str, str] = {
    "nhava sheva": "INNSA",
    "jnpt": "INNSA",
    "mumbai": "INNSA",
    "innsa": "INNSA",
    "mundra": "INMUN",
    "inmun": "INMUN",
    "chennai": "INMAA",
    "inmaa": "INMAA",
    "tughlakabad": "INTKD",
    "delhi": "INTKD",
    "intkd": "INTKD",
    "hamburg": "DEHAM",
    "deham": "DEHAM",
    "jebel ali": "AEJEA",
    "dubai": "AEJEA",
    "aejea": "AEJEA",
    "rotterdam": "NLRTM",
    "nlrtm": "NLRTM",
    "new york": "USNYC",
    "usnyc": "USNYC",
}

CONTAINER_RE = re.compile(r"\b(20GP|40HC|40GP|LCL|20FT|40FT)\b", re.IGNORECASE)
LOCODE_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{3}$")
HS_MENTION_RE = re.compile(r"\bHS[-\s:]?(\d{2,8})\b", re.IGNORECASE)


def extract_hs_prefix(text: str) -> Optional[str]:
    m = HS_MENTION_RE.search(text or "")
    return m.group(1) if m else None


def _normalize_locode(raw_val: Optional[str], fallback: str) -> str:
    if not raw_val:
        return fallback
    cleaned = str(raw_val).strip()
    lowered = cleaned.lower()
    for alias, code in PORT_ALIASES.items():
        if alias in lowered:
            return code
    upper = cleaned.upper()
    return upper if LOCODE_RE.match(upper) else fallback


class NLPIntentExplainerAgent:
    """Converts natural language into RFQDispatchRequest and builds Why-Matched tags."""

    AGENT_NAME = "NLPIntentExplainerAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def parse_intent_to_rfq(
        self,
        natural_text: str,
        default_shipment_id: str = "SHP-1001",
    ) -> Tuple[RFQDispatchRequest, CostTelemetry]:
        """Convert exporter plain English into validated RFQDispatchRequest JSON."""
        lowered = natural_text.lower()
        found_ports: List[Tuple[int, str]] = []
        for alias, locode in PORT_ALIASES.items():
            idx = lowered.find(alias)
            if idx != -1 and locode not in [p[1] for p in found_ports]:
                found_ports.append((idx, locode))
        found_ports.sort(key=lambda item: item[0])

        origin = found_ports[0][1] if len(found_ports) >= 1 else None
        destination = found_ports[1][1] if len(found_ports) >= 2 else None

        container = "40HC"
        if m := CONTAINER_RE.search(natural_text):
            raw_c = m.group(1).upper()
            container = {"20FT": "20GP", "40FT": "40HC"}.get(raw_c, raw_c)

        category = ServiceCategory.FREIGHT_FORWARDER
        if "customs" in lowered or re.search(r"\bcha\b", lowered):
            category = ServiceCategory.CUSTOMS_BROKER
        elif "transport" in lowered or "truck" in lowered:
            category = ServiceCategory.TRANSPORTER
        elif "warehouse" in lowered or re.search(r"\bcfs\b", lowered):
            category = ServiceCategory.WAREHOUSE

        cargo = "General Cargo"
        for kw, label in [
            ("textile", "Textiles"),
            ("cotton", "Textiles"),
            ("garment", "Textiles"),
            ("pharma", "Pharmaceuticals"),
            ("spice", "Agri & Spices"),
            ("mango", "Perishables"),
            ("auto", "Auto Parts"),
        ]:
            if kw in lowered:
                cargo = label
                break

        telemetry = CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            rule_hit="nlp_port_intent_parser",
        )

        if not origin or not destination:
            prompt = (
                "Extract RFQ JSON with keys: origin_locode (must be one of INNSA, INMUN, INMAA, INTKD), "
                "destination_locode (must be one of DEHAM, AEJEA, NLRTM, USNYC), "
                "service_category (freight_forwarder|customs_broker|transporter|warehouse), "
                "container_type (20GP|40HC|LCL), cargo_category."
            )
            try:
                ai_data, tin, tout, cost = call_fast_llm_json(prompt, natural_text)
                origin = origin or _normalize_locode(ai_data.get("origin_locode"), "INNSA")
                destination = destination or _normalize_locode(ai_data.get("destination_locode"), "AEJEA")
                raw_cat = str(ai_data.get("service_category") or "").strip().lower()
                if raw_cat in {c.value for c in ServiceCategory}:
                    category = ServiceCategory(raw_cat)
                container = str(ai_data.get("container_type") or container).upper()
                cargo = str(ai_data.get("cargo_category") or cargo)
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.LLM_FAST,
                    model_name=get_last_model_used(),
                    tokens_in=tin,
                    tokens_out=tout,
                    estimated_cost_usd=cost,
                    rule_hit="ollama_intent_fallback",
                )
            except LLMUnavailableError:
                origin = origin or "INNSA"
                destination = destination or "AEJEA"
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.DETERMINISTIC,
                    rule_hit="nlp_fallback_defaults_llm_unavailable",
                )

        rfq = RFQDispatchRequest(
            shipment_id=default_shipment_id,
            origin_locode=origin,
            destination_locode=destination,
            service_category=category,
            container_type=container,
            cargo_category=cargo,
        )

        self.bus.emit_event(
            event_type="NLP_INTENT_PARSED",
            source_agent=self.AGENT_NAME,
            target_agent="SmartMatchingAgent",
            shipment_id=default_shipment_id,
            payload=rfq.model_dump(mode="json"),
            telemetry=telemetry,
        )
        return rfq, telemetry

    def explain_matches(
        self,
        rfq: RFQDispatchRequest,
        results: List[PartnerMatchResult],
        hs_chapter: Optional[str] = None,
    ) -> List[PartnerMatchResult]:
        """Generate crisp Why-Matched tags & tradeoff summary from deterministic metrics."""
        for item in results:
            lsp = item.lsp
            tags: List[str] = [f"SLA {lsp.avg_sla_score:.0f}/100", f"{int(lsp.on_time_rate * 100)}% on-time"]
            if hs_chapter and hs_chapter in lsp.hs_track_records:
                tags.append(f"HS-{hs_chapter}: {lsp.hs_track_records[hs_chapter]} clearances")
            tags.append(f"Variance {lsp.quote_variance_pct:.1f}%")
            tags.append(f"{lsp.free_detention_days}d free detention")
            if lsp.surcharges_itemized:
                tags.append("Itemized surcharges")
            item.ai_tradeoff_summary = " | ".join(tags)

        self.bus.emit_event(
            event_type="WHY_MATCHED_GENERATED",
            source_agent=self.AGENT_NAME,
            target_agent="ExporterWorkspace",
            shipment_id=rfq.shipment_id,
            payload={"explained_count": len(results)},
            telemetry=CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="why_matched_tag_synthesizer",
            ),
        )
        return results
