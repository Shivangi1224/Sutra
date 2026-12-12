"""Schemas for Sutra Cargo Passport lenses, Baton handoffs, Conflict Radar, Quote Lock, Sight Receipts, and Magic-Link Guests."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from .common import BatonStatus, ChannelType, ConflictStatus, Currency, DocumentSightStatus, LensRole


class TransportExtract(BaseModel):
    """Price-free minted extract for transporters/drivers. Commercial pricing is strictly omitted."""

    shipment_id: str
    shipper_name: str
    pickup_address: str
    delivery_address: str
    total_packages: int = Field(..., gt=0)
    gross_weight_kg: float = Field(..., gt=0)
    ready_at: Optional[datetime] = None
    handling_notes: Optional[str] = None


class BatonChair(BaseModel):
    role: LensRole
    required: bool = True
    assigned_org_id: Optional[str] = None
    assigned_person_name: Optional[str] = None
    status: BatonStatus = BatonStatus.EMPTY
    offered_at: Optional[datetime] = None
    accepted_at: Optional[datetime] = None


class QuantityConflict(BaseModel):
    conflict_id: str
    shipment_id: str
    field_name: str
    value_a: Any
    author_a: str
    value_b: Any
    author_b: str
    status: ConflictStatus = ConflictStatus.OPEN
    resolution_note: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ConflictResolveRequest(BaseModel):
    status: ConflictStatus
    resolution_note: str = Field(..., min_length=3)
    revised_value: Optional[Any] = None


class QuoteLockRecord(BaseModel):
    quote_id: str
    shipment_id: str
    lsp_id: str
    locked_total_inr: float = Field(..., gt=0)
    inclusions: List[str] = Field(default_factory=list)
    locked_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class QuoteDriftAlert(BaseModel):
    quote_id: str
    shipment_id: str
    locked_total_inr: float
    attempted_total_inr: float
    drift_pct: float
    is_blocked: bool = True
    message: str


class DocumentSightReceipt(BaseModel):
    doc_id: str
    shipment_id: str
    doc_type: str
    version: int = Field(1, ge=1)
    sight_status: DocumentSightStatus = DocumentSightStatus.PRIVATE
    shared_with_roles: List[LensRole] = Field(default_factory=list)
    sighted_by: Optional[str] = None
    sighted_at: Optional[datetime] = None


class GuestTokenCreate(BaseModel):
    shipment_id: str
    lens: LensRole
    label: str = Field(..., description="e.g. 'SafeStore duty clerk' or 'Al Noor Garments'")
    expires_hours: int = Field(72, ge=1, le=720)


class GuestTokenInfo(BaseModel):
    token: str
    shipment_id: str
    lens: LensRole
    label: str
    revoked: bool = False
    expires_at: datetime


class GuestTallyUpdate(BaseModel):
    vehicle_no: Optional[str] = None
    package_count: int = Field(..., ge=0)
    condition: str = Field("good", pattern="^(good|damaged|short)$")
    notes: Optional[str] = None
    captured_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    client_seq_id: Optional[str] = None


class ReverseClockStep(BaseModel):
    step_name: str
    deadline_ist: datetime
    buffer_hours: float
    status: str
    slip_hours: float = 0.0
    holiday_note: Optional[str] = None


class PasteConfirmProposal(BaseModel):
    raw_text: str
    proposed_fields: Dict[str, Any] = Field(default_factory=dict)
    low_confidence_fields: List[str] = Field(default_factory=list)
    requires_human_confirmation: bool = True


class UserCurrencySettings(BaseModel):
    user_id: str = "default_exporter"
    default_currency: Currency = Currency.INR
    fx_rates_to_inr: Dict[str, float] = Field(default_factory=dict)
    fx_source: str = "live_api_with_fallback"
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OneClickRFQRequest(BaseModel):
    shipment_id: str
    service_categories: List[str]
    max_providers_per_category: int = Field(3, ge=1, le=10)
    dispatch_via_channels: List[ChannelType] = Field(
        default_factory=lambda: [ChannelType.EMAIL, ChannelType.WHATSAPP, ChannelType.LOGISYS_WEBHOOK]
    )


class OutboundDispatchReceipt(BaseModel):
    dispatch_id: str
    shipment_id: str
    lsp_id: str
    channel: ChannelType
    recipient: str
    status: str
    external_message_id: Optional[str] = None
    sent_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
