"""NLP Intent-to-JSON + Why-Matched Explainer Agent (deterministic first, Ollama fallback)."""

import re
from typing import Any, Dict, List, Optional, Tuple

from backend.agents.llm_client import LLMUnavailableError, call_fast_llm_json, get_last_model_used
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.data.trade_reference import UN_LOCODES
from backend.schemas.agent_bus import CostTelemetry
from backend.schemas.common import ExecutionMode, ServiceCategory
from backend.schemas.lsp import PartnerMatchResult, RFQDispatchRequest

PORT_ALIASES: Dict[str, str] = {
    "nhava sheva": "INNSA",
    "jnpt": "INNSA",
    "mumbai air": "INBOM",
    "csmia": "INBOM",
    "mumbai": "INNSA",
    "innsa": "INNSA",
    "inbom": "INBOM",
    "mundra": "INMUN",
    "inmun": "INMUN",
    "chennai": "INMAA",
    "inmaa": "INMAA",
    "tughlakabad": "INTKD",
    "intkd": "INTKD",
    "delhi air": "INDEL",
    "igia": "INDEL",
    "delhi": "INTKD",
    "indel": "INDEL",
    "pipavav": "INPAV",
    "inpav": "INPAV",
    "hazira": "INHAZ",
    "inhaz": "INHAZ",
    "cochin": "INCOK",
    "kochi": "INCOK",
    "incok": "INCOK",
    "kolkata": "INKOL",
    "inkol": "INKOL",
    "visakhapatnam": "INVTZ",
    "vizag": "INVTZ",
    "invtz": "INVTZ",
    "tuticorin": "INTUT",
    "intut": "INTUT",
    "bengaluru": "INBLR",
    "bangalore": "INBLR",
    "inblr": "INBLR",
    "hamburg": "DEHAM",
    "deham": "DEHAM",
    "jebel ali": "AEJEA",
    "dubai": "AEJEA",
    "aejea": "AEJEA",
    "jeddah": "SAJED",
    "sajed": "SAJED",
    "salalah": "OMSLL",
    "omsll": "OMSLL",
    "rotterdam": "NLRTM",
    "nlrtm": "NLRTM",
    "antwerp": "BEANR",
    "beanr": "BEANR",
    "felixstowe": "GBFXT",
    "gbfxt": "GBFXT",
    "new york": "USNYC",
    "usnyc": "USNYC",
    "los angeles": "USLAX",
    "uslax": "USLAX",
    "singapore": "SGSIN",
    "sgsin": "SGSIN",
    "shanghai": "CNSHA",
    "cnsha": "CNSHA",
    "yokohama": "JPYOK",
    "jpyok": "JPYOK",
}

STOPWORDS = {
    "a", "an", "the", "for", "from", "to", "out", "of", "in", "at", "with", "and",
    "or", "need", "looking", "find", "reliable", "best", "good", "partner", "partners",
    "agent", "agents", "provider", "providers", "no", "charges", "charge", "surprise",
    "fees", "fee", "under", "below", "less", "than", "max", "up", "via", "on", "by",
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

    def parse_directory_query(
        self,
        natural_text: str,
        *,
        default_shipment_id: str = "SHP-1001",
        hs_chapter: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], RFQDispatchRequest, CostTelemetry]:
        """Extract explicit directory filters without forcing hardcoded origin/category when unspecified."""
        text = (natural_text or "").strip()
        lowered = text.lower()

        found_ports: List[Tuple[int, str, str]] = []
        seen_codes: set[str] = set()
        for alias, locode in sorted(PORT_ALIASES.items(), key=lambda kv: len(kv[0]), reverse=True):
            idx = lowered.find(alias)
            if idx != -1 and locode not in seen_codes:
                # Avoid splitting words like "cargo" or "in"
                if re.search(rf"\b{re.escape(alias)}\b", lowered):
                    found_ports.append((idx, locode, alias))
                    seen_codes.add(locode)
        found_ports.sort(key=lambda item: item[0])

        origin: Optional[str] = None
        destination: Optional[str] = None
        if len(found_ports) >= 2:
            origin = found_ports[0][1]
            destination = found_ports[1][1]
        elif len(found_ports) == 1:
            code = found_ports[0][1]
            info = UN_LOCODES.get(code, {})
            if info.get("country") == "IN" and not re.search(rf"\bto\s+{re.escape(found_ports[0][2])}\b", lowered):
                origin = code
            else:
                destination = code

        explicit_category: Optional[ServiceCategory] = None
        category_label: Optional[str] = None
        if "customs" in lowered or re.search(r"\bcha\b", lowered) or "clearing" in lowered:
            explicit_category = ServiceCategory.CUSTOMS_BROKER
            category_label = "Customs agent"
        elif "shipping line" in lowered or "ocean carrier" in lowered or re.search(r"\bliner\b", lowered):
            explicit_category = ServiceCategory.SHIPPING_LINE
            category_label = "Shipping line"
        elif "transporter" in lowered or "truck" in lowered or "haulage" in lowered:
            explicit_category = ServiceCategory.TRANSPORTER
            category_label = "Transporter"
        elif "warehouse" in lowered or re.search(r"\bcfs\b", lowered) or "consolidation" in lowered:
            explicit_category = ServiceCategory.WAREHOUSE
            category_label = "Warehouse / CFS"
        elif "forwarder" in lowered or "forwarding" in lowered:
            explicit_category = ServiceCategory.FREIGHT_FORWARDER
            category_label = "Freight forwarder"

        hs_prefix: Optional[str] = hs_chapter.replace(".", "").strip() if hs_chapter else None
        if not hs_prefix:
            hs_match = re.search(r"\bhs[\s\-:]*(\d{2,8})\b", lowered)
            if hs_match:
                hs_prefix = hs_match.group(1)

        cargo_label = "General Cargo"
        cargo_hs_rules = [
            (("mango", "mangoes", "fruit", "perishable", "perishables"), "08", "Fresh fruit & perishables"),
            (("spice", "spices", "turmeric", "cumin", "chilli", "chillies"), "09", "Spices"),
            (("rice", "basmati", "agro"), "10", "Agro"),
            (("chemical", "chemicals", "api", "hazmat"), "29", "Chemicals"),
            (("pharma", "pharmaceutical", "medicament", "cold chain", "coldchain"), "30", "Pharma"),
            (("leather", "footwear", "handbag"), "42", "Leather"),
            (("cotton", "textile", "textiles", "apparel", "garment", "t-shirt", "tshirt", "shirt", "towel"), "61", "Textiles & Apparel"),
            (("auto", "shaft", "vehicle", "gear", "engineering", "bolt"), "87", "Auto & Engineering"),
        ]
        for kws, chap, lbl in cargo_hs_rules:
            if any(kw in lowered for kw in kws):
                cargo_label = lbl
                if not hs_prefix:
                    hs_prefix = chap
                break

        cert: Optional[str] = None
        for c_kw, c_val in [
            ("apeda", "APEDA"),
            ("aeo", "AEO"),
            ("gdp", "GDP Pharma"),
            ("imdg", "IMDG"),
            ("fiata", "FIATA"),
            ("iata", "IATA"),
            ("c-tpat", "C-TPAT"),
            ("ctpat", "C-TPAT"),
        ]:
            if c_kw in lowered:
                cert = c_val
                break
        if not cert and hs_prefix and hs_prefix.startswith("08"):
            if "mango" in lowered or "fruit" in lowered or "perishable" in lowered:
                cert = "APEDA"

        max_variance: Optional[float] = None
        var_match = re.search(r"(?:under|below|max|<=|up to)\s*(\d+(?:\.\d+)?)\s*%", lowered)
        if var_match:
            max_variance = float(var_match.group(1))
        elif "no surprise" in lowered or "no hidden" in lowered or "zero surprise" in lowered:
            max_variance = 2.0

        surcharges_itemized: Optional[bool] = (
            True if ("no surprise" in lowered or "no hidden" in lowered or "itemized" in lowered) else None
        )

        container = "20GP"
        if m := CONTAINER_RE.search(text):
            raw_c = m.group(1).upper()
            container = {"20FT": "20GP", "40FT": "40HC"}.get(raw_c, raw_c)

        raw_tokens = re.findall(r"[a-z0-9]{2,}", lowered)
        text_terms = [t for t in raw_tokens if t not in STOPWORDS]

        chips: List[str] = []
        if category_label:
            chips.append(category_label)
        if hs_prefix:
            hs_chip = f"HS {hs_prefix}"
            if cargo_label != "General Cargo":
                hs_chip += f" · {cargo_label.lower()}"
            if cert:
                hs_chip += f" · {cert}"
            chips.append(hs_chip)
        elif cert:
            chips.append(f"Cert: {cert}")
        elif cargo_label != "General Cargo":
            chips.append(cargo_label)
        if origin:
            chips.append(origin)
        if destination:
            chips.append(f"→ {destination}")
        if max_variance is not None:
            chips.append(f"Variance ≤ {max_variance:g}%")
        if not chips and text_terms:
            chips.append(f"Keyword: {text}")

        rfq = RFQDispatchRequest(
            shipment_id=default_shipment_id,
            origin_locode=origin or "INNSA",
            destination_locode=destination or "AEJEA",
            service_category=explicit_category or ServiceCategory.FREIGHT_FORWARDER,
            container_type=container,
            cargo_category=cargo_label,
        )
        filters: Dict[str, Any] = {
            "origin": origin,
            "destination": destination,
            "service_category": explicit_category.value if explicit_category else None,
            "hs_prefix": hs_prefix,
            "cert": cert,
            "max_variance_pct": max_variance,
            "surcharges_itemized": surcharges_itemized,
            "cargo_label": cargo_label if cargo_label != "General Cargo" else None,
            "text_terms": text_terms,
            "understood_chips": chips,
        }
        telemetry = CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            rule_hit="nlp_directory_query_parser",
        )
        return filters, rfq, telemetry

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
