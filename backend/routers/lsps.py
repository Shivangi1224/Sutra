"""Verified LSP Discovery (Capability Graph), Smart Partner Matching, and Normalized Quotes endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from backend.agents.nlp_agent import extract_hs_prefix
from backend.agents.orchestrator import default_orchestrator
from backend.core.events import record_event
from backend.core.validators import check_lsp_capability, score_lsp_match
from backend.db.database import get_session
from backend.db.models import LSPTable, QuoteTable, ShipmentTable
from backend.schemas.common import ServiceCategory
from backend.schemas.lsp import (
    LSPProfile,
    NormalizedQuote,
    PartnerMatchResult,
    RFQDispatchRequest,
)

router = APIRouter(tags=["LSPs & Quotes"])


@router.get("/api/lsps", response_model=List[LSPProfile])
def list_lsps(
    origin: Optional[str] = Query(default=None, description="Origin UN/LOCODE filter"),
    destination: Optional[str] = Query(default=None, description="Destination UN/LOCODE filter"),
    category: Optional[ServiceCategory] = Query(default=None, description="LSP service category"),
    hs_prefix: Optional[str] = Query(default=None, description="HS chapter/prefix e.g. 6109, 0804, 3004"),
    cert: Optional[str] = Query(default=None, description="Required certification e.g. AEO, APEDA, GDP, IMDG"),
    max_variance_pct: Optional[float] = Query(default=None, ge=0.0, description="Max quote-to-invoice variance %"),
    surcharges_itemized: Optional[bool] = Query(default=None, description="Require upfront itemized surcharges"),
    session: Session = Depends(get_session),
) -> List[LSPProfile]:
    rows = session.exec(select(LSPTable)).all()
    profiles = [row.to_schema() for row in rows]

    filtered: List[LSPProfile] = []
    for profile in profiles:
        if surcharges_itemized is not None and profile.surcharges_itemized != surcharges_itemized:
            continue
        eligible, _reasons = check_lsp_capability(
            profile,
            origin=origin,
            destination=destination,
            category=category.value if category else None,
            hs_prefix=hs_prefix,
            required_cert=cert,
            max_variance_pct=max_variance_pct,
        )
        if eligible:
            filtered.append(profile)

    filtered.sort(key=lambda item: (item.avg_sla_score - item.quote_variance_pct), reverse=True)
    return filtered


@router.get("/api/lsps/capability-check")
def check_capability_graph(
    origin: Optional[str] = Query(default=None),
    destination: Optional[str] = Query(default=None),
    category: Optional[ServiceCategory] = Query(default=None),
    hs_prefix: Optional[str] = Query(default=None),
    cert: Optional[str] = Query(default=None),
    max_variance_pct: Optional[float] = Query(default=None, ge=0.0),
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Return eligible LSPs plus explicitly disqualified LSPs with deterministic reasons."""
    rows = session.exec(select(LSPTable)).all()
    eligible_list: List[Dict[str, Any]] = []
    disqualified_list: List[Dict[str, Any]] = []

    for row in rows:
        profile = row.to_schema()
        eligible, reasons = check_lsp_capability(
            profile,
            origin=origin,
            destination=destination,
            category=category.value if category else None,
            hs_prefix=hs_prefix,
            required_cert=cert,
            max_variance_pct=max_variance_pct,
        )
        entry = {
            "lsp_id": profile.lsp_id,
            "company_name": profile.company_name,
            "service_category": profile.service_category.value,
            "eligible": eligible,
            "disqualification_reasons": reasons,
            "hs_track_records": profile.hs_track_records,
            "quote_variance_pct": profile.quote_variance_pct,
        }
        if eligible:
            eligible_list.append(entry)
        else:
            disqualified_list.append(entry)

    return {
        "eligible_count": len(eligible_list),
        "disqualified_count": len(disqualified_list),
        "eligible": eligible_list,
        "disqualified": disqualified_list,
    }


class NLPMatchRequest(BaseModel):
    query: str = Field(..., min_length=3)
    shipment_id: str = "SHP-1001"
    hs_chapter: Optional[str] = None


@router.post("/api/match", response_model=List[PartnerMatchResult])
def match_partners(
    payload: RFQDispatchRequest,
    session: Session = Depends(get_session),
) -> List[PartnerMatchResult]:
    rows = session.exec(
        select(LSPTable).where(LSPTable.service_category == payload.service_category.value)
    ).all()
    profiles = [row.to_schema() for row in rows]
    results = default_orchestrator.matching.match_partners(payload, profiles, top_k=10)
    results = default_orchestrator.nlp.explain_matches(payload, results)

    record_event(
        session,
        event_type="RFQ_MATCHED",
        source_agent="partner-matcher-agent",
        target_agent="xportpro-workspace",
        shipment_id=payload.shipment_id,
        payload={
            "origin": payload.origin_locode.upper(),
            "destination": payload.destination_locode.upper(),
            "service_category": payload.service_category.value,
            "matched_count": len(results),
            "top_lsp": results[0].lsp.lsp_id if results else None,
        },
    )
    session.commit()
    return results


@router.post("/api/match/nlp")
def match_partners_nlp(
    payload: NLPMatchRequest,
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Convert natural-language request via NLPIntentExplainerAgent (Ollama fallback) and rank LSPs."""
    rfq, telemetry = default_orchestrator.nlp.parse_intent_to_rfq(
        payload.query,
        default_shipment_id=payload.shipment_id,
    )
    effective_hs = extract_hs_prefix(payload.query) or payload.hs_chapter
    rows = session.exec(
        select(LSPTable).where(LSPTable.service_category == rfq.service_category.value)
    ).all()
    all_profiles = [row.to_schema() for row in rows]

    eligible_profiles: List[LSPProfile] = []
    disqualified: List[Dict[str, Any]] = []
    for p in all_profiles:
        if effective_hs:
            ok, reasons = check_lsp_capability(
                p,
                origin=rfq.origin_locode,
                destination=rfq.destination_locode,
                category=rfq.service_category.value,
                hs_prefix=effective_hs,
            )
            if ok:
                eligible_profiles.append(p)
            else:
                disqualified.append(
                    {"lsp_id": p.lsp_id, "company_name": p.company_name, "reasons": reasons}
                )
        else:
            eligible_profiles.append(p)

    results = default_orchestrator.matching.match_partners(rfq, eligible_profiles, top_k=10)
    results = default_orchestrator.nlp.explain_matches(rfq, results, hs_chapter=effective_hs)

    record_event(
        session,
        event_type="NLP_PARTNER_MATCHED",
        source_agent="nlp-intent-explainer-agent",
        target_agent="xportpro-workspace",
        shipment_id=rfq.shipment_id,
        payload={
            "query": payload.query,
            "effective_hs": effective_hs,
            "parsed_rfq": rfq.model_dump(mode="json"),
            "matched_count": len(results),
            "disqualified_count": len(disqualified),
        },
        telemetry=telemetry,
    )
    session.commit()
    return {
        "parsed_rfq": rfq.model_dump(mode="json"),
        "effective_hs": effective_hs,
        "telemetry": telemetry.model_dump(mode="json"),
        "matches": [m.model_dump(mode="json") for m in results],
        "disqualified": disqualified,
    }


@router.get("/api/shipments/{shipment_id}/quotes", response_model=List[NormalizedQuote])
def list_shipment_quotes(
    shipment_id: str,
    session: Session = Depends(get_session),
) -> List[NormalizedQuote]:
    if session.get(ShipmentTable, shipment_id) is None:
        raise HTTPException(status_code=404, detail=f"Shipment '{shipment_id}' not found")
    rows = session.exec(
        select(QuoteTable).where(QuoteTable.shipment_id == shipment_id)
    ).all()
    quotes = [row.to_schema() for row in rows]
    quotes.sort(key=lambda q: q.total_usd)
    return quotes
