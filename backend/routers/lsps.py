"""Verified LSP Discovery, Smart Partner Matching, and Normalized Quotes endpoints."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from backend.core.events import record_event
from backend.core.validators import score_lsp_match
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
    session: Session = Depends(get_session),
) -> List[LSPProfile]:
    stmt = select(LSPTable)
    if category is not None:
        stmt = stmt.where(LSPTable.service_category == category.value)

    rows = session.exec(stmt).all()
    profiles = [row.to_schema() for row in rows]

    origin_norm = origin.strip().upper() if origin else None
    dest_norm = destination.strip().upper() if destination else None

    filtered: List[LSPProfile] = []
    for profile in profiles:
        if origin_norm and dest_norm:
            lane = f"{origin_norm}-{dest_norm}"
            if (
                lane not in profile.trade_lanes
                and origin_norm not in profile.supported_locodes
            ):
                continue
        elif origin_norm and origin_norm not in profile.supported_locodes:
            continue
        elif dest_norm and dest_norm not in profile.supported_locodes:
            continue
        filtered.append(profile)

    filtered.sort(key=lambda item: item.avg_sla_score, reverse=True)
    return filtered


@router.post("/api/match", response_model=List[PartnerMatchResult])
def match_partners(
    payload: RFQDispatchRequest,
    session: Session = Depends(get_session),
) -> List[PartnerMatchResult]:
    rows = session.exec(
        select(LSPTable).where(LSPTable.service_category == payload.service_category.value)
    ).all()
    results = [score_lsp_match(row.to_schema(), payload) for row in rows]
    results.sort(key=lambda r: r.match_score, reverse=True)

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
