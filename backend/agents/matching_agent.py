"""Code-first Smart Partner Discovery, Matching & Quote Normalizer Agent."""

from typing import Dict, List
from uuid import uuid4

from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import CostTelemetry
from backend.schemas.common import ChannelType, Currency, ExecutionMode
from backend.schemas.lsp import LSPProfile, NormalizedQuote, PartnerMatchResult, RFQDispatchRequest

# Reference FX rates for apples-to-apples multi-currency quote comparison
FX_TO_INR: Dict[Currency, float] = {
    Currency.INR: 1.0,
    Currency.USD: 84.50,
    Currency.EUR: 89.20,
    Currency.AED: 23.00,
    Currency.GBP: 107.10,
    Currency.SGD: 62.80,
}


class SmartMatchingAgent:
    """Deterministic lane/category filtering + SLA scoring + FX quote normalization."""

    AGENT_NAME = "SmartMatchingAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def match_partners(
        self,
        rfq: RFQDispatchRequest,
        directory: List[LSPProfile],
        top_k: int = 5,
    ) -> List[PartnerMatchResult]:
        """Hard-filter LSPs in code first, score deterministically, and emit Bus event."""
        lane = f"{rfq.origin_locode}-{rfq.destination_locode}"
        candidates: List[PartnerMatchResult] = []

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
            },
            telemetry=CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="sql_lane_sla_matcher",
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
    ) -> NormalizedQuote:
        """Deterministically convert multi-currency quotes to INR and USD for fair comparison."""
        total_orig = round(freight_amount + local_charges + customs_fee, 2)
        fx_inr = FX_TO_INR[original_currency]
        total_inr = round(total_orig * fx_inr, 2)
        total_usd = round(total_inr / FX_TO_INR[Currency.USD], 2)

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
            },
            telemetry=CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="fx_quote_normalizer",
            ),
        )
        return quote
