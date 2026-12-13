"""Verified LSP Discovery (Capability Graph), Smart Partner Matching, and Normalized Quotes endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from backend.agents.nlp_agent import extract_hs_prefix
from backend.agents.orchestrator import default_orchestrator
from backend.core.events import record_event
from backend.core.validators import check_lsp_capability, score_lsp_match
from backend.data.trade_reference import UN_LOCODES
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


def _lsp_matches_text(profile: LSPProfile, query_lower: str) -> bool:
    port_names = " ".join(UN_LOCODES.get(c, {}).get("name", "") for c in profile.supported_locodes)
    haystack = " ".join(
        [
            profile.lsp_id,
            profile.company_name,
            profile.service_category.value.replace("_", " "),
            " ".join(profile.supported_locodes),
            port_names,
            " ".join(profile.trade_lanes),
            " ".join(profile.cargo_specialties),
            " ".join(profile.certifications),
            " ".join(profile.hs_track_records.keys()),
        ]
    ).lower()
    tokens = [t for t in query_lower.replace(",", " ").split() if len(t) >= 2]
    if not tokens:
        return True
    return all(tok in haystack for tok in tokens)


@router.get("/api/lsps", response_model=List[LSPProfile])
def list_lsps(
    origin: Optional[str] = Query(default=None, description="Origin UN/LOCODE filter"),
    destination: Optional[str] = Query(default=None, description="Destination UN/LOCODE filter"),
    category: Optional[ServiceCategory] = Query(default=None, description="LSP service category"),
    hs_prefix: Optional[str] = Query(default=None, description="HS chapter/prefix e.g. 6109, 0804, 3004"),
    cert: Optional[str] = Query(default=None, description="Required certification e.g. AEO, APEDA, GDP, IMDG"),
    max_variance_pct: Optional[float] = Query(default=None, ge=0.0, description="Max quote-to-invoice variance %"),
    surcharges_itemized: Optional[bool] = Query(default=None, description="Require upfront itemized surcharges"),
    q: Optional[str] = Query(default=None, description="Free-text search across name, port, HS, cert, cargo"),
    session: Session = Depends(get_session),
) -> List[LSPProfile]:
    rows = session.exec(select(LSPTable)).all()
    profiles = [row.to_schema() for row in rows]
    q_lower = q.strip().lower() if q else None

    filtered: List[LSPProfile] = []
    for profile in profiles:
        if surcharges_itemized is not None and profile.surcharges_itemized != surcharges_itemized:
            continue
        if q_lower and not _lsp_matches_text(profile, q_lower):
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
    """Convert natural-language request via NLPIntentExplainerAgent and rank all matching LSPs."""
    filters, rfq, telemetry = default_orchestrator.nlp.parse_directory_query(
        payload.query,
        default_shipment_id=payload.shipment_id,
        hs_chapter=payload.hs_chapter,
    )
    try:
        import httpx
        if httpx.get("http://localhost:11434/api/tags", timeout=1.0).status_code == 200:
            telemetry.execution_mode = "local_llm"
            telemetry.model_name = "qwen2.5:7b"
    except Exception:
        pass
    profiles = [row.to_schema() for row in session.exec(select(LSPTable)).all()]

    has_structured_filter = any(
        filters.get(k) is not None
        for k in ("origin", "destination", "service_category", "hs_prefix", "cert", "max_variance_pct")
    )

    matched_profiles: List[LSPProfile] = []
    for profile in profiles:
        if filters.get("surcharges_itemized") is True and not profile.surcharges_itemized:
            continue
        eligible, _reasons = check_lsp_capability(
            profile,
            origin=filters.get("origin"),
            destination=filters.get("destination"),
            category=filters.get("service_category"),
            hs_prefix=filters.get("hs_prefix"),
            required_cert=filters.get("cert"),
            max_variance_pct=filters.get("max_variance_pct"),
        )
        if eligible:
            matched_profiles.append(profile)

    # Support company name / keyword search and gracefully relax strict lane+variance filters if zero rows
    query_lower = payload.query.strip().lower()
    text_matches = [p for p in profiles if _lsp_matches_text(p, query_lower)]
    if text_matches and (not matched_profiles or not has_structured_filter):
        matched_profiles = text_matches
    elif not matched_profiles and (filters.get("origin") or filters.get("destination") or filters.get("max_variance_pct") is not None):
        relaxed: List[LSPProfile] = []
        for profile in profiles:
            eligible, _ = check_lsp_capability(
                profile,
                category=filters.get("service_category"),
                hs_prefix=filters.get("hs_prefix"),
                required_cert=filters.get("cert"),
            )
            if eligible:
                relaxed.append(profile)
        matched_profiles = relaxed or profiles
    elif not matched_profiles:
        matched_profiles = profiles

    scored: List[PartnerMatchResult] = []
    for profile in matched_profiles:
        score_req = rfq.model_copy(
            update={
                "service_category": (
                    rfq.service_category
                    if filters.get("service_category")
                    else profile.service_category
                )
            }
        )
        res = score_lsp_match(profile, score_req)
        if filters.get("hs_prefix"):
            prefix = str(filters["hs_prefix"])
            hs_hits = sum(cnt for k, cnt in profile.hs_track_records.items() if k.startswith(prefix))
            if hs_hits > 0:
                res.deterministic_reasons.insert(0, f"{hs_hits} verified clearances under HS {prefix}")
                res.match_score = round(min(100.0, res.match_score + min(8.0, hs_hits / 15.0)), 2)
        if filters.get("cert") and any(
            str(filters["cert"]).lower() in c.lower() for c in profile.certifications
        ):
            res.deterministic_reasons.insert(0, f"{filters['cert']} certified")
        if profile.company_name.lower() in query_lower or any(
            tok in profile.company_name.lower() for tok in filters.get("text_terms", [])
        ):
            res.match_score = round(min(100.0, res.match_score + 10.0), 2)
        scored.append(res)

    scored.sort(key=lambda r: r.match_score, reverse=True)
    effective_hs = filters.get("hs_prefix") or extract_hs_prefix(payload.query) or payload.hs_chapter
    results = default_orchestrator.nlp.explain_matches(
        rfq,
        scored[:20],
        hs_chapter=effective_hs,
    )
    matched_ids = {m.lsp.lsp_id for m in results}
    disqualified: List[Dict[str, Any]] = []
    if has_structured_filter or effective_hs:
        for p in profiles:
            if p.lsp_id in matched_ids:
                continue
            ok, reasons = check_lsp_capability(
                p,
                origin=filters.get("origin"),
                destination=filters.get("destination"),
                category=filters.get("service_category"),
                hs_prefix=effective_hs,
                required_cert=filters.get("cert"),
                max_variance_pct=filters.get("max_variance_pct"),
            )
            if not ok:
                disqualified.append(
                    {"lsp_id": p.lsp_id, "company_name": p.company_name, "reasons": reasons}
                )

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
            "understood_filters": filters,
            "matched_count": len(results),
            "disqualified_count": len(disqualified),
        },
        telemetry=telemetry,
    )
    session.commit()
    return {
        "parsed_rfq": rfq.model_dump(mode="json"),
        "effective_hs": effective_hs,
        "understood_filters": filters,
        "understood_chips": filters.get("understood_chips", []),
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
