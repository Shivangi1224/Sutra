"""Reference trade data and global database search endpoints."""

from typing import Any, Dict, List
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select

from backend.agents.nlp_agent import STOPWORDS
from backend.data.trade_reference import FX_RATES_TO_INR, HS_CODES, UN_LOCODES
from backend.db.database import get_session
from backend.db.models import (
    DocumentSightReceiptTable,
    LSPTable,
    QuoteTable,
    ShipmentTable,
)

router = APIRouter(tags=["Trade Reference"])


@router.get("/api/reference/ports")
def list_ports() -> List[Dict[str, Any]]:
    return list(UN_LOCODES.values())


@router.get("/api/reference/hs-codes")
def list_hs_codes() -> List[Dict[str, Any]]:
    return list(HS_CODES.values())


@router.get("/api/reference/fx-rates")
def list_fx_rates() -> Dict[str, float]:
    return {currency.value: rate for currency, rate in FX_RATES_TO_INR.items()}


def _tokens_match(text: str, tokens: List[str]) -> bool:
    hay = text.lower()
    meaningful = [t for t in tokens if t not in STOPWORDS] or tokens
    return all(tok in hay for tok in meaningful)


@router.get("/api/search")
def global_search(
    q: str = Query(default="", description="Search across shipments, LSP partners, quotes, docs, HS codes, ports"),
    limit: int = Query(default=25, ge=1, le=100),
    session: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Search across all SQLite tables and trade reference datasets without hardcoded single-result caps."""
    raw = q.strip()
    tokens = [t for t in raw.lower().replace(",", " ").split() if t]

    shipments = [
        row.to_schema()
        for row in session.exec(select(ShipmentTable).order_by(ShipmentTable.created_at.desc())).all()
    ]
    lsps = [row.to_schema() for row in session.exec(select(LSPTable)).all()]
    quotes = [row.to_schema() for row in session.exec(select(QuoteTable)).all()]
    docs = [row.to_schema() for row in session.exec(select(DocumentSightReceiptTable)).all()]

    if not tokens:
        return {
            "query": raw,
            "total": len(shipments) + len(lsps) + len(quotes) + len(docs),
            "shipments": [s.model_dump(mode="json") for s in shipments[:limit]],
            "lsps": [l.model_dump(mode="json") for l in lsps[:limit]],
            "quotes": [qt.model_dump(mode="json") for qt in quotes[:limit]],
            "documents": [d.model_dump(mode="json") for d in docs[:limit]],
            "hs_codes": list(HS_CODES.values())[:limit],
            "ports": list(UN_LOCODES.values())[:limit],
        }

    matched_shipments = []
    for s in shipments:
        origin_name = UN_LOCODES.get(s.origin_locode, {}).get("name", "")
        dest_name = UN_LOCODES.get(s.destination_locode, {}).get("name", "")
        items_text = " ".join(f"{i.description} {i.hs_code}" for i in s.items)
        hay = f"{s.shipment_id} {s.exporter_name} {s.origin_locode} {origin_name} {s.destination_locode} {dest_name} {s.incoterm.value} {s.status.value} {s.container_type} {items_text}"
        if _tokens_match(hay, tokens):
            matched_shipments.append(s.model_dump(mode="json"))

    matched_lsps = []
    for l in lsps:
        port_names = " ".join(UN_LOCODES.get(c, {}).get("name", "") for c in l.supported_locodes)
        hay = " ".join([
            l.lsp_id,
            l.company_name,
            l.service_category.value,
            l.service_category.value.replace("_", " "),
            " ".join(l.supported_locodes),
            port_names,
            " ".join(l.trade_lanes),
            " ".join(l.cargo_specialties),
            " ".join(l.certifications),
            " ".join(l.hs_track_records.keys()),
        ])
        if _tokens_match(hay, tokens):
            matched_lsps.append(l.model_dump(mode="json"))

    matched_quotes = []
    for qt in quotes:
        hay = f"{qt.quote_id} {qt.shipment_id} {qt.lsp_id} {qt.lsp_name} {qt.original_currency.value} {qt.total_inr} {qt.notes or ''}"
        if _tokens_match(hay, tokens):
            matched_quotes.append(qt.model_dump(mode="json"))

    matched_docs = []
    for d in docs:
        hay = f"{d.doc_id} {d.shipment_id} {d.doc_type} {d.doc_type.replace('_', ' ')} {d.sight_status.value} {d.sighted_by or ''}"
        if _tokens_match(hay, tokens):
            matched_docs.append(d.model_dump(mode="json"))

    matched_hs = [
        h for h in HS_CODES.values()
        if _tokens_match(f"{h['hs_code']} {h['description']} {h['sector']} hs {h['chapter']}", tokens)
    ]
    matched_ports = [
        p for p in UN_LOCODES.values()
        if _tokens_match(f"{p['locode']} {p['name']} {p['country']} {p['region']}", tokens)
    ]

    return {
        "query": raw,
        "total": len(matched_shipments) + len(matched_lsps) + len(matched_quotes) + len(matched_docs),
        "shipments": matched_shipments[:limit],
        "lsps": matched_lsps[:limit],
        "quotes": matched_quotes[:limit],
        "documents": matched_docs[:limit],
        "hs_codes": matched_hs[:limit],
        "ports": matched_ports[:limit],
    }
