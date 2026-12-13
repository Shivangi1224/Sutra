"""Code-first Smart Partner Discovery, Semantic AI Matching & Live FX Normalizer."""

import os
import time
from typing import Dict, List, Optional, Tuple
from uuid import uuid4

import httpx

from backend.agents.llm_client import cosine_similarity, get_embedding
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import CostTelemetry
from backend.schemas.common import ChannelType, Currency, ExecutionMode
from backend.schemas.lsp import LSPProfile, NormalizedQuote, PartnerMatchResult, RFQDispatchRequest

# Offline deterministic reference FX rates (fallback if FX API unreachable)
FX_TO_INR: Dict[Currency, float] = {
    Currency.INR: 1.0,
    Currency.USD: 84.50,
    Currency.EUR: 89.20,
    Currency.AED: 23.00,
    Currency.GBP: 107.10,
    Currency.SGD: 62.80,
}

_FX_CACHE: Tuple[float, Dict[Currency, float]] | None = None
_FX_TTL_SECONDS = 900.0


def get_live_fx_to_inr(force_refresh: bool = False) -> Tuple[Dict[Currency, float], str]:
    """Fetch live FX rates from open.er-api.com with 15m cache and static fallback."""
    global _FX_CACHE
    now = time.time()
    if not force_refresh and _FX_CACHE is not None and (now - _FX_CACHE[0]) < _FX_TTL_SECONDS:
        return _FX_CACHE[1], "cache:live_fx_api"

    fx_url = os.getenv("FX_API_URL", "https://open.er-api.com/v6/latest/USD")
    try:
        with httpx.Client(timeout=3.0) as client:
            resp = client.get(fx_url)
            resp.raise_for_status()
            rates = resp.json().get("rates", {})
        inr_per_usd = float(rates["INR"])
        live_map: Dict[Currency, float] = {Currency.INR: 1.0, Currency.USD: round(inr_per_usd, 4)}
        for curr in (Currency.EUR, Currency.AED, Currency.GBP, Currency.SGD):
            live_map[curr] = round(inr_per_usd / float(rates[curr.value]), 4)
        _FX_CACHE = (now, live_map)
        return live_map, "live_fx_api"
    except Exception:
        return dict(FX_TO_INR), "fallback:static_fx"


def _token_overlap_similarity(text_a: str, text_b: str) -> float:
    tokens_a = {t for t in text_a.lower().replace(",", " ").replace("&", " ").split() if len(t) > 2}
    tokens_b = {t for t in text_b.lower().replace(",", " ").replace("&", " ").split() if len(t) > 2}
    if not tokens_a or not tokens_b:
        return 0.0
    return len(tokens_a & tokens_b) / min(len(tokens_a), len(tokens_b))


class SmartMatchingAgent:
    """Hard deterministic lane/category filters + nomic-embed-text semantic cargo score + FX."""

    AGENT_NAME = "SmartMatchingAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def match_partners(
        self,
        rfq: RFQDispatchRequest,
        directory: List[LSPProfile],
        top_k: int = 5,
        use_semantic_ai: bool = True,
    ) -> List[PartnerMatchResult]:
        """Hard-filter LSPs in code first, score with rules + nomic-embed-text, emit Bus event."""
        lane = f"{rfq.origin_locode}-{rfq.destination_locode}"
        candidates: List[PartnerMatchResult] = []
        used_embedding_model = "deterministic"
        query_vec: Optional[List[float]] = None
        ollama_checked = False
        embed_calls = 0

        for lsp in directory:
            if lsp.service_category != rfq.service_category:
                continue
            if rfq.origin_locode not in lsp.supported_locodes:
                continue

            reasons: List[str] = [
                f"Verified {lsp.service_category.value} active at {rfq.origin_locode}"
            ]
            lane_bonus = 0.0
            if lane in lsp.trade_lanes:
                lane_bonus = 15.0
                reasons.append(f"Proven experience on lane {lane}")

            cargo_bonus = 0.0
            if any(rfq.cargo_category.lower() in c.lower() for c in lsp.cargo_specialties):
                cargo_bonus = 10.0
                reasons.append(f"Handles {rfq.cargo_category} cargo")
            elif use_semantic_ai and lsp.cargo_specialties:
                if not ollama_checked:
                    query_vec, _ = get_embedding(rfq.cargo_category)
                    ollama_checked = True
                spec_text = ", ".join(lsp.cargo_specialties)
                if query_vec is not None and embed_calls < 4:
                    spec_vec, source = get_embedding(spec_text)
                    embed_calls += 1
                else:
                    spec_vec, source = (None, "fallback")

                if query_vec is not None and spec_vec is not None:
                    sim = cosine_similarity(query_vec, spec_vec)
                    used_embedding_model = source
                    if sim >= 0.45:
                        cargo_bonus = round(sim * 10.0, 2)
                        reasons.append(f"Semantic cargo match ({sim:.2f} via nomic-embed-text)")
                else:
                    sim = _token_overlap_similarity(rfq.cargo_category, spec_text)
                    if sim >= 0.25:
                        cargo_bonus = round(sim * 10.0, 2)
                        reasons.append(f"Cargo keyword overlap ({sim:.2f})")

            cert_bonus = min(10.0, len(lsp.certifications) * 3.5)
            if lsp.certifications:
                reasons.append(f"Certifications: {', '.join(lsp.certifications)}")

            variance_penalty = min(10.0, lsp.quote_variance_pct * 1.2)
            detention_bonus = 4.0 if lsp.free_detention_days >= 10 else 0.0
            if lsp.surcharges_itemized:
                reasons.append("Itemized surcharges (no hidden THC/BL)")

            raw_score = (
                0.40 * lsp.avg_sla_score
                + 0.35 * (lsp.on_time_rate * 100.0)
                + lane_bonus
                + cargo_bonus
                + cert_bonus
                + detention_bonus
                - variance_penalty
            )
            score = round(min(100.0, raw_score), 2)
            summary = (
                f"SLA {lsp.avg_sla_score}/100, {int(lsp.on_time_rate * 100)}% on-time, "
                f"connects via {lsp.preferred_channel.value}."
            )
            candidates.append(
                PartnerMatchResult(
                    lsp=lsp,
                    match_score=score,
                    deterministic_reasons=reasons,
                    ai_tradeoff_summary=summary,
                )
            )

        candidates.sort(key=lambda r: r.match_score, reverse=True)
        top_results = candidates[:top_k]

        exec_mode = (
            ExecutionMode.LLM_FAST if "nomic-embed-text" in used_embedding_model else ExecutionMode.DETERMINISTIC
        )
        self.bus.emit_event(
            event_type="PARTNERS_MATCHED",
            source_agent=self.AGENT_NAME,
            target_agent="MilestoneCoordinatorAgent",
            shipment_id=rfq.shipment_id,
            payload={
                "service_category": rfq.service_category.value,
                "lane": lane,
                "matched_count": len(top_results),
                "top_lsp": top_results[0].lsp.company_name if top_results else None,
                "semantic_engine": used_embedding_model,
            },
            telemetry=CostTelemetry(
                execution_mode=exec_mode,
                model_name=used_embedding_model if exec_mode == ExecutionMode.LLM_FAST else "none",
                estimated_cost_usd=0.0,
                rule_hit="capability_graph_plus_semantic_matcher",
            ),
        )
        return top_results

    def normalize_quote(
        self,
        *,
        shipment_id: str,
        lsp_id: str,
        lsp_name: str,
        source_channel: ChannelType,
        original_currency: Currency,
        freight_amount: float,
        local_charges: float = 0.0,
        customs_fee: float = 0.0,
        transit_days: int = 21,
        notes: str | None = None,
        use_live_fx: bool = False,
    ) -> NormalizedQuote:
        """Convert multi-currency quotes to INR and USD (live FX API optional with static fallback)."""
        fx_table, fx_source = get_live_fx_to_inr() if use_live_fx else (FX_TO_INR, "deterministic_fx")
        total_orig = round(freight_amount + local_charges + customs_fee, 2)
        fx_inr = fx_table[original_currency]
        total_inr = round(total_orig * fx_inr, 2)
        total_usd = round(total_inr / fx_table[Currency.USD], 2)

        quote = NormalizedQuote(
            quote_id=f"QT-{uuid4().hex[:8].upper()}",
            shipment_id=shipment_id,
            lsp_id=lsp_id,
            lsp_name=lsp_name,
            source_channel=source_channel,
            original_currency=original_currency,
            freight_amount=freight_amount,
            local_charges=local_charges,
            customs_fee=customs_fee,
            total_original=total_orig,
            total_inr=total_inr,
            total_usd=total_usd,
            transit_days=transit_days,
            notes=notes,
        )

        self.bus.emit_event(
            event_type="QUOTE_NORMALIZED",
            source_agent=self.AGENT_NAME,
            target_agent="ExporterWorkspace",
            shipment_id=shipment_id,
            payload={
                "quote_id": quote.quote_id,
                "lsp_name": lsp_name,
                "total_inr": total_inr,
                "total_usd": total_usd,
                "fx_source": fx_source,
            },
            telemetry=CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit=f"fx_quote_normalizer:{fx_source}",
            ),
        )
        return quote
