"""Schemas for Verified LSP Directory, Smart Matching, and Normalized Quotes."""

from datetime import date
from typing import List, Optional
from pydantic import BaseModel, Field

from .common import ChannelType, Currency, ServiceCategory


class LSPProfile(BaseModel):
    lsp_id: str
    company_name: str
    service_category: ServiceCategory
    supported_locodes: List[str]
    trade_lanes: List[str]
    cargo_specialties: List[str]
    certifications: List[str] = Field(default_factory=list)
    hs_track_records: dict[str, int] = Field(
        default_factory=dict,
        description="Verified clearances count by HS chapter/prefix e.g. {'0804': 64, '6109': 42}",
    )
    quote_variance_pct: float = Field(0.0, ge=0.0, description="Avg quote-to-invoice variance %")
    free_detention_days: int = Field(7, ge=0)
    surcharges_itemized: bool = True
    avg_sla_score: float = Field(..., ge=0.0, le=100.0)
    on_time_rate: float = Field(..., ge=0.0, le=1.0)
    preferred_channel: ChannelType


class RFQDispatchRequest(BaseModel):
    shipment_id: str
    origin_locode: str
    destination_locode: str
    service_category: ServiceCategory
    container_type: str
    cargo_category: str


class NormalizedQuote(BaseModel):
    quote_id: str
    shipment_id: str
    lsp_id: str
    lsp_name: str
    source_channel: ChannelType
    original_currency: Currency
    freight_amount: float = Field(..., ge=0)
    local_charges: float = Field(..., ge=0)
    customs_fee: float = Field(0.0, ge=0)
    total_original: float = Field(..., ge=0)
    total_inr: float = Field(..., ge=0)
    total_usd: float = Field(..., ge=0)
    transit_days: int = Field(..., gt=0)
    valid_until: Optional[date] = None
    notes: Optional[str] = None


class PartnerMatchResult(BaseModel):
    lsp: LSPProfile
    match_score: float = Field(..., ge=0.0, le=100.0)
    deterministic_reasons: List[str]
    ai_tradeoff_summary: Optional[str] = None
