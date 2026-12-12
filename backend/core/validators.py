"""Deterministic code-first domain validators, LSP matching, and channel parsers."""

import re
from typing import Any, Dict, List, Optional, Tuple

from backend.data.trade_reference import HS_CODES, UN_LOCODES
from backend.schemas.agent_bus import (
    ChannelIngestRequest,
    CompanyWorkflowMapping,
    CostTelemetry,
)
from backend.schemas.common import ExecutionMode, ShipmentStatus
from backend.schemas.lsp import LSPProfile, PartnerMatchResult, RFQDispatchRequest
from backend.schemas.shipment import DocumentCheckRequest, ShipmentCreate, ShipmentRecord

CONTAINER_PATTERN = re.compile(r"\b([A-Z]{4}\d{7})\b")
SHIPMENT_ID_PATTERN = re.compile(r"\b(SHP-\d{4}-\d{3,})\b", re.IGNORECASE)
LOCODE_CANDIDATE_PATTERN = re.compile(r"\b([A-Z]{5})\b")
AMOUNT_CURRENCY_PATTERN = re.compile(
    r"\b(USD|EUR|INR|AED|GBP|SGD)\s*[:\-]?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b",
    re.IGNORECASE,
)

DEFAULT_MILESTONE_KEYWORDS: Dict[str, ShipmentStatus] = {
    "quote accepted": ShipmentStatus.QUOTE_ACCEPTED,
    "booked": ShipmentStatus.BOOKED,
    "booking confirmed": ShipmentStatus.BOOKED,
    "carting": ShipmentStatus.CARTING,
    "stuffed": ShipmentStatus.CARTING,
    "customs filed": ShipmentStatus.CUSTOMS_FILED,
    "sb filed": ShipmentStatus.CUSTOMS_FILED,
    "shipping bill filed": ShipmentStatus.CUSTOMS_FILED,
    "leo done": ShipmentStatus.LEO_GRANTED,
    "leo granted": ShipmentStatus.LEO_GRANTED,
    "gate in": ShipmentStatus.GATE_IN,
    "gated in": ShipmentStatus.GATE_IN,
    "vessel sailed": ShipmentStatus.VESSEL_SAILED,
    "sailed": ShipmentStatus.VESSEL_SAILED,
    "shipped on board": ShipmentStatus.VESSEL_SAILED,
    "delivered": ShipmentStatus.DELIVERED,
}


def validate_known_locode(locode: str) -> Tuple[bool, str]:
    """Ensure LOCODE exists in the curated real UN/LOCODE reference table."""
    code = locode.strip().upper()
    if code not in UN_LOCODES:
        return False, f"Unknown UN/LOCODE '{code}'. Must be a valid registered port/ICD code."
    return True, f"Verified UN/LOCODE {code} ({UN_LOCODES[code]['name']})"


def validate_shipment_domain_rules(payload: ShipmentCreate) -> List[str]:
    """Run deterministic domain checks beyond basic Pydantic schema validation."""
    errors: List[str] = []
    ok_origin, msg_origin = validate_known_locode(payload.origin_locode)
    if not ok_origin:
        errors.append(msg_origin)
    ok_dest, msg_dest = validate_known_locode(payload.destination_locode)
    if not ok_dest:
        errors.append(msg_dest)

    for idx, item in enumerate(payload.items, start=1):
        if item.hs_code not in HS_CODES:
            # Allow any valid 6/8-digit HS code format, but validate chapter prefix is non-zero
            if item.hs_code.startswith("00"):
                errors.append(f"Item #{idx}: invalid HS chapter '00' in {item.hs_code}")
    return errors


def verify_document_against_shipment(
    doc: DocumentCheckRequest,
    shipment: ShipmentRecord,
) -> Tuple[bool, List[str]]:
    """Deterministically verify document HS codes, cartons, weights, and invoice math."""
    discrepancies: List[str] = []

    if doc.gross_weight_kg < doc.net_weight_kg:
        discrepancies.append(
            f"Document gross_weight_kg ({doc.gross_weight_kg}) < net_weight_kg ({doc.net_weight_kg})"
        )

    expected_cartons = sum(item.cartons for item in shipment.items)
    if doc.total_cartons != expected_cartons:
        discrepancies.append(
            f"Carton count mismatch: document has {doc.total_cartons}, shipment expects {expected_cartons}"
        )

    expected_net = round(sum(item.net_weight_kg for item in shipment.items), 2)
    if abs(doc.net_weight_kg - expected_net) > 0.5:
        discrepancies.append(
            f"Net weight mismatch: document has {doc.net_weight_kg} kg, shipment expects {expected_net} kg"
        )

    expected_gross = round(sum(item.gross_weight_kg for item in shipment.items), 2)
    if abs(doc.gross_weight_kg - expected_gross) > 0.5:
        discrepancies.append(
            f"Gross weight mismatch: document has {doc.gross_weight_kg} kg, shipment expects {expected_gross} kg"
        )

    if abs(doc.invoice_total - shipment.invoice_total) > 0.10:
        discrepancies.append(
            f"Invoice total mismatch: document has {doc.invoice_total}, shipment expects {shipment.invoice_total}"
        )

    shipment_hs = {item.hs_code for item in shipment.items}
    doc_hs = {code.replace(".", "").strip() for code in doc.hs_codes}
    missing_hs = sorted(shipment_hs - doc_hs)
    extra_hs = sorted(doc_hs - shipment_hs)
    if missing_hs:
        discrepancies.append(f"Missing shipment HS codes in document: {missing_hs}")
    if extra_hs:
        discrepancies.append(f"Unexpected HS codes in document not on shipment: {extra_hs}")

    return len(discrepancies) == 0, discrepancies


def check_lsp_capability(
    lsp: LSPProfile,
    *,
    origin: Optional[str] = None,
    destination: Optional[str] = None,
    category: Optional[str] = None,
    hs_prefix: Optional[str] = None,
    required_cert: Optional[str] = None,
    max_variance_pct: Optional[float] = None,
) -> Tuple[bool, List[str]]:
    """Deterministic Capability Graph check returning (eligible, disqualification_reasons)."""
    disqualifications: List[str] = []

    if category and lsp.service_category.value != category:
        disqualifications.append(
            f"Service category mismatch: provider is {lsp.service_category.value}, required {category}"
        )

    origin_norm = origin.strip().upper() if origin else None
    dest_norm = destination.strip().upper() if destination else None
    if origin_norm and dest_norm:
        lane = f"{origin_norm}-{dest_norm}"
        if lane not in lsp.trade_lanes and origin_norm not in lsp.supported_locodes:
            disqualifications.append(f"Does not serve trade lane {lane} or origin {origin_norm}")
    elif origin_norm and origin_norm not in lsp.supported_locodes:
        disqualifications.append(f"Does not support origin UN/LOCODE {origin_norm}")
    elif dest_norm and dest_norm not in lsp.supported_locodes:
        disqualifications.append(f"Does not support destination UN/LOCODE {dest_norm}")

    if hs_prefix:
        prefix = hs_prefix.replace(".", "").strip()
        has_hs = any(
            k.startswith(prefix) or prefix.startswith(k)
            for k in lsp.hs_track_records.keys()
        )
        if not has_hs:
            disqualifications.append(f"No verified clearances recorded for HS prefix '{prefix}'")

    if required_cert:
        cert_norm = required_cert.strip().lower()
        if not any(cert_norm in c.lower() for c in lsp.certifications):
            disqualifications.append(f"Missing required certification '{required_cert}'")

    if max_variance_pct is not None and lsp.quote_variance_pct > max_variance_pct:
        disqualifications.append(
            f"Avg quote-to-invoice variance {lsp.quote_variance_pct}% exceeds max {max_variance_pct}%"
        )

    return len(disqualifications) == 0, disqualifications


def score_lsp_match(lsp: LSPProfile, req: RFQDispatchRequest) -> PartnerMatchResult:
    """Deterministically score an LSP against an RFQ's lane, cargo, SLA, variance, and certifications."""
    score = 0.0
    reasons: List[str] = []

    lane = f"{req.origin_locode.upper()}-{req.destination_locode.upper()}"
    origin = req.origin_locode.upper()
    destination = req.destination_locode.upper()

    if lsp.service_category == req.service_category:
        score += 20.0
        reasons.append(f"Exact service category match ({lsp.service_category.value})")

    if lane in lsp.trade_lanes:
        score += 30.0
        reasons.append(f"Active trade lane {lane}")
    else:
        if origin in lsp.supported_locodes:
            score += 15.0
            reasons.append(f"Covers origin {origin}")
        if destination in lsp.supported_locodes:
            score += 10.0
            reasons.append(f"Covers destination {destination}")

    cargo_norm = req.cargo_category.strip().lower()
    if any(spec.lower() == cargo_norm for spec in lsp.cargo_specialties):
        score += 15.0
        reasons.append(f"Cargo specialty match ({req.cargo_category})")

    sla_pts = round((lsp.avg_sla_score / 100.0) * 12.0 + lsp.on_time_rate * 8.0, 2)
    score += sla_pts
    reasons.append(f"SLA {lsp.avg_sla_score}/100 & {int(lsp.on_time_rate * 100)}% on-time")

    # Quote-to-invoice variance hygiene bonus/penalty
    if lsp.quote_variance_pct <= 2.0:
        score += 7.0
        reasons.append(f"Low quote variance (+{lsp.quote_variance_pct}%)")
    elif lsp.quote_variance_pct <= 3.5:
        score += 3.5
        reasons.append(f"Moderate quote variance (+{lsp.quote_variance_pct}%)")
    else:
        reasons.append(f"Higher quote variance (+{lsp.quote_variance_pct}%)")

    if lsp.surcharges_itemized:
        score += 3.0
        reasons.append(f"Itemized surcharges, {lsp.free_detention_days} free detention days")

    if lsp.certifications:
        cert_pts = min(5.0, float(len(lsp.certifications)) * 1.5)
        score += cert_pts
        reasons.append(f"Certified: {', '.join(lsp.certifications[:3])}")

    final_score = round(min(100.0, score), 2)
    tradeoff = (
        f"Prefers {lsp.preferred_channel.value}; avg variance +{lsp.quote_variance_pct}%; "
        f"{'direct lane specialist' if lane in lsp.trade_lanes else 'multi-port coverage'} "
        f"with {int(lsp.on_time_rate * 100)}% on-time reliability."
    )

    return PartnerMatchResult(
        lsp=lsp,
        match_score=final_score,
        deterministic_reasons=reasons,
        ai_tradeoff_summary=tradeoff,
    )


def parse_channel_deterministically(
    req: ChannelIngestRequest,
    mapping: Optional[CompanyWorkflowMapping] = None,
) -> Tuple[Dict[str, Any], CostTelemetry]:
    """Parse structured payloads or known text patterns deterministically ($0.000) before any LLM."""
    parsed: Dict[str, Any] = {
        "company_id": req.company_id,
        "channel": req.channel.value,
        "shipment_id": req.shipment_id,
    }

    # 1. Structured JSON/CSV payload mapped via cached CompanyWorkflowMapping
    if req.raw_payload:
        normalized: Dict[str, Any] = {}
        header_map = mapping.header_map if mapping else {}
        milestone_aliases = {
            k.lower(): v for k, v in (mapping.milestone_aliases.items() if mapping else [])
        }
        for key, value in req.raw_payload.items():
            canonical_key = header_map.get(key, key)
            if canonical_key == "target_status" and isinstance(value, str):
                mapped_status = milestone_aliases.get(value.strip().lower(), value.strip().upper())
                normalized[canonical_key] = mapped_status
            else:
                normalized[canonical_key] = value
        parsed.update(normalized)
        if not parsed.get("shipment_id") and normalized.get("shipment_id"):
            parsed["shipment_id"] = normalized["shipment_id"]
        return parsed, CostTelemetry(
            execution_mode=ExecutionMode.DETERMINISTIC,
            model_name="none",
            tokens_in=0,
            tokens_out=0,
            estimated_cost_usd=0.0,
            rule_hit="cached_company_workflow_mapping" if mapping else "structured_payload_direct",
        )

    # 2. Unstructured WhatsApp / Email text: run deterministic regex + alias matching first
    text = (req.raw_text or "").strip()
    if text:
        containers = CONTAINER_PATTERN.findall(text.upper())
        if containers:
            parsed["containers"] = containers

        if not parsed.get("shipment_id"):
            shp_match = SHIPMENT_ID_PATTERN.search(text)
            if shp_match:
                parsed["shipment_id"] = shp_match.group(1).upper()

        locodes = [c for c in LOCODE_CANDIDATE_PATTERN.findall(text.upper()) if c in UN_LOCODES]
        if locodes:
            parsed["detected_locodes"] = locodes

        amt_match = AMOUNT_CURRENCY_PATTERN.search(text)
        if amt_match:
            parsed["detected_currency"] = amt_match.group(1).upper()
            parsed["detected_amount"] = float(amt_match.group(2).replace(",", ""))

        lower_text = text.lower()
        fsm_rank = {status.value: idx for idx, status in enumerate(ShipmentStatus)}
        matched_statuses: List[str] = []
        if mapping:
            for alias, canonical_status in mapping.milestone_aliases.items():
                if alias.lower() in lower_text:
                    matched_statuses.append(canonical_status)
        for keyword, status_enum in DEFAULT_MILESTONE_KEYWORDS.items():
            if keyword in lower_text:
                matched_statuses.append(status_enum.value)

        detected_status: Optional[str] = None
        if matched_statuses:
            detected_status = max(matched_statuses, key=lambda s: fsm_rank.get(s, -1))
            parsed["matched_milestones"] = sorted(set(matched_statuses), key=lambda s: fsm_rank.get(s, -1))

        if detected_status:
            parsed["detected_milestone"] = detected_status
            return parsed, CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                model_name="none",
                tokens_in=0,
                tokens_out=0,
                estimated_cost_usd=0.0,
                rule_hit="deterministic_regex_and_alias_parser",
            )

        # If text had recognizable locodes/containers/amounts without milestone keyword, still deterministic
        if containers or locodes or amt_match:
            return parsed, CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                model_name="none",
                tokens_in=0,
                tokens_out=0,
                estimated_cost_usd=0.0,
                rule_hit="deterministic_entity_regex_parser",
            )

    # 3. Unseen format fallback telemetry (delegates to Agentic LLM workflow when plugged in)
    parsed["needs_llm_fallback"] = True
    parsed["raw_text"] = text
    return parsed, CostTelemetry(
        execution_mode=ExecutionMode.LLM_FAST,
        model_name="gemini-2.5-flash-fallback-stub",
        tokens_in=max(1, len(text.split()) * 2),
        tokens_out=32,
        estimated_cost_usd=0.0004,
        rule_hit="unseen_format_fallback",
    )
