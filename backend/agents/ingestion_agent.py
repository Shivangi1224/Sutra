"""Code-first Ingestion & Workflow-Bender Agent."""

import re
from typing import Any, Dict, Optional

from backend.adapters.logisys_adapter import parse_logisys_webhook
from backend.adapters.workflow_cache import WorkflowMappingStore, default_workflow_store
from backend.agents.llm_client import LLMUnavailableError, call_fast_llm_json, get_last_model_used
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import ChannelIngestRequest, CompanyWorkflowMapping, CostTelemetry
from backend.schemas.common import ChannelType, Currency, ExecutionMode, ShipmentStatus, TicketSeverity

SHIPMENT_ID_RE = re.compile(r"\b(SHP-\d{3,6}(?:-\d{1,4})?)\b", re.IGNORECASE)
QUOTE_FREIGHT_RE = re.compile(
    r"(?:ocean\s*freight|freight)\s*[:\-]?\s*(USD|EUR|INR|AED|GBP|SGD)\s*([\d,]+(?:\.\d+)?)",
    re.IGNORECASE,
)
QUOTE_LOCAL_RE = re.compile(
    r"(?:local\s*charges|local)\s*[:\-]?\s*(USD|EUR|INR|AED|GBP|SGD)\s*([\d,]+(?:\.\d+)?)",
    re.IGNORECASE,
)
TRANSIT_RE = re.compile(r"transit\s*[:\-]?\s*(\d{1,3})\s*days?", re.IGNORECASE)

GLOBAL_MILESTONE_KEYWORDS: list[tuple[str, ShipmentStatus]] = [
    ("leo granted", ShipmentStatus.LEO_GRANTED),
    ("let export", ShipmentStatus.LEO_GRANTED),
    ("sb filed", ShipmentStatus.CUSTOMS_FILED),
    ("shipping bill filed", ShipmentStatus.CUSTOMS_FILED),
    ("gate in", ShipmentStatus.GATE_IN),
    ("gated in", ShipmentStatus.GATE_IN),
    ("vessel sailed", ShipmentStatus.VESSEL_SAILED),
    ("shipped on board", ShipmentStatus.VESSEL_SAILED),
    ("delivered", ShipmentStatus.DELIVERED),
    ("stuffed", ShipmentStatus.CARTING),
    ("booking confirmed", ShipmentStatus.BOOKED),
]


class IngestionWorkflowAgent:
    """Normalizes Logi-Sys, Email, WhatsApp, and CSV inputs deterministically first."""

    AGENT_NAME = "IngestionWorkflowAgent"

    def __init__(
        self,
        bus: AgentEventBus = default_bus,
        workflow_store: WorkflowMappingStore = default_workflow_store,
    ) -> None:
        self.bus = bus
        self.workflow_store = workflow_store

    def ingest(self, req: ChannelIngestRequest) -> Dict[str, Any]:
        """Parse channel input with $0 deterministic rules first, LLM fallback only if unseen."""
        shipment_id = req.shipment_id or self._extract_shipment_id(req.raw_text) or "UNKNOWN"

        # 1. Softlink Logi-Sys structured webhook ($0.000)
        if req.channel == ChannelType.LOGISYS_WEBHOOK and req.raw_payload:
            parsed = parse_logisys_webhook(req.raw_payload)
            sid = parsed.get("shipment_id") or shipment_id
            telemetry = CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="logisys_webhook_parser",
            )
            self.bus.emit_event(
                event_type="MILESTONE_PARSED",
                source_agent=self.AGENT_NAME,
                target_agent="MilestoneCoordinatorAgent",
                shipment_id=sid,
                payload=parsed,
                telemetry=telemetry,
            )
            return {"kind": "milestone", "parsed": parsed, "telemetry": telemetry}

        # 2. Learned company column mapping for CSV / JSON dicts ($0.000)
        if req.raw_payload:
            mapped = self.workflow_store.apply_header_map(
                req.company_id, req.channel, req.raw_payload
            )
            if mapped:
                sid = str(mapped.get("shipment_id") or shipment_id)
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.DETERMINISTIC,
                    rule_hit=f"workflow_cache:{req.company_id}",
                )
                self.bus.emit_event(
                    event_type="QUOTE_PARSED",
                    source_agent=self.AGENT_NAME,
                    target_agent="SmartMatchingAgent",
                    shipment_id=sid,
                    payload=mapped,
                    telemetry=telemetry,
                )
                return {"kind": "quote", "parsed": mapped, "telemetry": telemetry}

        # 3. Deterministic text parsing (company aliases + regexes, $0.000)
        if req.raw_text:
            quote = self._try_parse_quote_text(req.raw_text)
            if quote:
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.DETERMINISTIC,
                    rule_hit="regex_quote_parser",
                )
                self.bus.emit_event(
                    event_type="QUOTE_PARSED",
                    source_agent=self.AGENT_NAME,
                    target_agent="SmartMatchingAgent",
                    shipment_id=shipment_id,
                    payload=quote,
                    telemetry=telemetry,
                )
                return {"kind": "quote", "parsed": quote, "telemetry": telemetry}

            status = self.workflow_store.resolve_milestone_alias(
                req.company_id, req.channel, req.raw_text
            )
            rule_name = f"company_alias:{req.company_id}"
            if status is None:
                status = self._match_global_milestone(req.raw_text)
                rule_name = "global_milestone_keywords"

            if status is not None:
                parsed = {
                    "shipment_id": shipment_id,
                    "target_status": status.value,
                    "notes": req.raw_text.strip(),
                }
                telemetry = CostTelemetry(
                    execution_mode=ExecutionMode.DETERMINISTIC,
                    rule_hit=rule_name,
                )
                self.bus.emit_event(
                    event_type="MILESTONE_PARSED",
                    source_agent=self.AGENT_NAME,
                    target_agent="MilestoneCoordinatorAgent",
                    shipment_id=shipment_id,
                    payload=parsed,
                    telemetry=telemetry,
                )
                return {"kind": "milestone", "parsed": parsed, "telemetry": telemetry}

        # 4. Tiered Fast-LLM Fallback ONLY when deterministic parsers fail
        return self._llm_fallback_and_learn(req, shipment_id)

    def _extract_shipment_id(self, text: Optional[str]) -> Optional[str]:
        if not text:
            return None
        match = SHIPMENT_ID_RE.search(text)
        return match.group(1).upper() if match else None

    def _match_global_milestone(self, text: str) -> Optional[ShipmentStatus]:
        lowered = text.lower()
        for keyword, status in GLOBAL_MILESTONE_KEYWORDS:
            if keyword in lowered:
                return status
        return None

    def _try_parse_quote_text(self, text: str) -> Optional[Dict[str, Any]]:
        freight_match = QUOTE_FREIGHT_RE.search(text)
        if not freight_match:
            return None
        currency = Currency(freight_match.group(1).upper()).value
        freight = float(freight_match.group(2).replace(",", ""))
        local_match = QUOTE_LOCAL_RE.search(text)
        local = float(local_match.group(2).replace(",", "")) if local_match else 0.0
        transit_match = TRANSIT_RE.search(text)
        transit = int(transit_match.group(1)) if transit_match else 21
        return {
            "original_currency": currency,
            "freight_amount": freight,
            "local_charges": local,
            "transit_days": transit,
        }

    def _llm_fallback_and_learn(self, req: ChannelIngestRequest, shipment_id: str) -> Dict[str, Any]:
        valid_statuses = {s.value for s in ShipmentStatus}
        prompt = (
            "Extract logistics milestone or quote JSON. Keys: "
            "kind ('milestone'|'quote'|'unknown'), "
            "target_status (MUST be one of RFQ_SENT, QUOTE_ACCEPTED, BOOKED, CARTING, "
            "CUSTOMS_FILED, LEO_GRANTED, GATE_IN, VESSEL_SAILED, DELIVERED, or null), "
            "phrase_alias (short lowercase trigger phrase from input or null), "
            "freight_amount (float or null), original_currency (INR|USD|EUR|AED or null), transit_days (int or null)."
        )
        raw_input = req.raw_text or str(req.raw_payload or "")
        try:
            data, tin, tout, cost = call_fast_llm_json(prompt, raw_input)
            telemetry = CostTelemetry(
                execution_mode=ExecutionMode.LLM_FAST,
                model_name=get_last_model_used(),
                tokens_in=tin,
                tokens_out=tout,
                estimated_cost_usd=cost,
                rule_hit="llm_fallback_learned",
            )
            raw_status = str(data.get("target_status") or "").strip().upper()
            if raw_status in valid_statuses:
                data["target_status"] = raw_status
                # Only cache validated ShipmentStatus aliases so bad LLM output never poisons cache
                if data.get("phrase_alias"):
                    alias_key = str(data["phrase_alias"]).strip().lower()
                    existing = self.workflow_store.get_mapping(req.company_id, req.channel)
                    if existing:
                        existing.milestone_aliases[alias_key] = raw_status
                    else:
                        self.workflow_store.save_mapping(
                            CompanyWorkflowMapping(
                                company_id=req.company_id,
                                company_name=req.company_id,
                                channel=req.channel,
                                milestone_aliases={alias_key: raw_status},
                            )
                        )
            else:
                data["target_status"] = None
                if data.get("kind") == "milestone":
                    ticket = self.bus.create_ticket(
                        shipment_id=shipment_id,
                        title="Unmapped milestone status from LLM extraction",
                        description=f"LLM returned unvalidated status for message: {raw_input[:120]}",
                        created_by_agent=self.AGENT_NAME,
                        assigned_to_agent="HumanOps",
                        severity=TicketSeverity.WARNING,
                        telemetry=telemetry,
                    )
                    return {"kind": "escalated", "ticket": ticket, "telemetry": telemetry}

            self.bus.emit_event(
                event_type="UNSTRUCTURED_PARSED",
                source_agent=self.AGENT_NAME,
                target_agent="MilestoneCoordinatorAgent",
                shipment_id=shipment_id,
                payload=data,
                telemetry=telemetry,
            )
            return {"kind": data.get("kind", "unknown"), "parsed": data, "telemetry": telemetry}
        except LLMUnavailableError as exc:
            telemetry = CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="unparsed_escalated_to_human",
            )
            ticket = self.bus.create_ticket(
                shipment_id=shipment_id,
                title="Unrecognized partner message format",
                description=f"Deterministic parser could not match message and LLM unavailable: {exc}",
                created_by_agent=self.AGENT_NAME,
                assigned_to_agent="HumanOps",
                severity=TicketSeverity.WARNING,
                telemetry=telemetry,
            )
            return {"kind": "escalated", "ticket": ticket, "telemetry": telemetry}
