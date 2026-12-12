"""SQLModel database tables and Pydantic schema converters."""

from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional
from sqlmodel import Column, Field, JSON, SQLModel

from backend.schemas.agent_bus import (
    AgentEvent,
    CompanyWorkflowMapping,
    CoordinationTicket,
    CostTelemetry,
)
from backend.schemas.common import (
    ChannelType,
    ConflictStatus,
    Currency,
    DocumentSightStatus,
    Incoterm,
    LensRole,
    ServiceCategory,
    ShipmentStatus,
    TicketSeverity,
    TicketStatus,
)
from backend.schemas.lsp import LSPProfile, NormalizedQuote
from backend.schemas.shipment import CargoItem, ShipmentRecord
from backend.schemas.sutra import (
    DocumentSightReceipt,
    GuestTokenInfo,
    QuantityConflict,
    QuoteLockRecord,
    UserCurrencySettings,
)


class ShipmentTable(SQLModel, table=True):
    __tablename__ = "shipments"

    shipment_id: str = Field(primary_key=True)
    exporter_name: str
    origin_locode: str = Field(index=True)
    destination_locode: str = Field(index=True)
    incoterm: str
    currency: str
    container_type: str
    items_json: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))
    invoice_total: float
    required_services_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    status: str = Field(default=ShipmentStatus.RFQ_SENT.value, index=True)
    available_docs_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    assigned_lsps_json: Dict[str, str] = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> ShipmentRecord:
        return ShipmentRecord(
            shipment_id=self.shipment_id,
            exporter_name=self.exporter_name,
            origin_locode=self.origin_locode,
            destination_locode=self.destination_locode,
            incoterm=Incoterm(self.incoterm),
            currency=Currency(self.currency),
            container_type=self.container_type,
            items=[CargoItem(**item) for item in self.items_json],
            invoice_total=self.invoice_total,
            required_services=[ServiceCategory(s) for s in self.required_services_json],
            status=ShipmentStatus(self.status),
            available_docs=list(self.available_docs_json),
            assigned_lsps=dict(self.assigned_lsps_json),
        )

    @classmethod
    def from_schema(cls, record: ShipmentRecord) -> "ShipmentTable":
        return cls(
            shipment_id=record.shipment_id,
            exporter_name=record.exporter_name,
            origin_locode=record.origin_locode,
            destination_locode=record.destination_locode,
            incoterm=record.incoterm.value,
            currency=record.currency.value,
            container_type=record.container_type,
            items_json=[item.model_dump() for item in record.items],
            invoice_total=record.invoice_total,
            required_services_json=[s.value for s in record.required_services],
            status=record.status.value,
            available_docs_json=list(record.available_docs),
            assigned_lsps_json=dict(record.assigned_lsps),
        )


class LSPTable(SQLModel, table=True):
    __tablename__ = "lsps"

    lsp_id: str = Field(primary_key=True)
    company_name: str
    service_category: str = Field(index=True)
    supported_locodes_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    trade_lanes_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    cargo_specialties_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    certifications_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    hs_track_records_json: Dict[str, int] = Field(default_factory=dict, sa_column=Column(JSON))
    quote_variance_pct: float = 0.0
    free_detention_days: int = 7
    surcharges_itemized: bool = True
    avg_sla_score: float
    on_time_rate: float
    preferred_channel: str

    def to_schema(self) -> LSPProfile:
        return LSPProfile(
            lsp_id=self.lsp_id,
            company_name=self.company_name,
            service_category=ServiceCategory(self.service_category),
            supported_locodes=list(self.supported_locodes_json),
            trade_lanes=list(self.trade_lanes_json),
            cargo_specialties=list(self.cargo_specialties_json),
            certifications=list(self.certifications_json),
            hs_track_records=dict(self.hs_track_records_json),
            quote_variance_pct=self.quote_variance_pct,
            free_detention_days=self.free_detention_days,
            surcharges_itemized=self.surcharges_itemized,
            avg_sla_score=self.avg_sla_score,
            on_time_rate=self.on_time_rate,
            preferred_channel=ChannelType(self.preferred_channel),
        )

    @classmethod
    def from_schema(cls, profile: LSPProfile) -> "LSPTable":
        return cls(
            lsp_id=profile.lsp_id,
            company_name=profile.company_name,
            service_category=profile.service_category.value,
            supported_locodes_json=list(profile.supported_locodes),
            trade_lanes_json=list(profile.trade_lanes),
            cargo_specialties_json=list(profile.cargo_specialties),
            certifications_json=list(profile.certifications),
            hs_track_records_json=dict(profile.hs_track_records),
            quote_variance_pct=profile.quote_variance_pct,
            free_detention_days=profile.free_detention_days,
            surcharges_itemized=profile.surcharges_itemized,
            avg_sla_score=profile.avg_sla_score,
            on_time_rate=profile.on_time_rate,
            preferred_channel=profile.preferred_channel.value,
        )


class QuoteTable(SQLModel, table=True):
    __tablename__ = "quotes"

    quote_id: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    lsp_id: str = Field(index=True)
    lsp_name: str
    source_channel: str
    original_currency: str
    freight_amount: float
    local_charges: float
    customs_fee: float = 0.0
    total_original: float
    total_inr: float
    total_usd: float
    transit_days: int
    valid_until: Optional[date] = None
    notes: Optional[str] = None

    def to_schema(self) -> NormalizedQuote:
        return NormalizedQuote(
            quote_id=self.quote_id,
            shipment_id=self.shipment_id,
            lsp_id=self.lsp_id,
            lsp_name=self.lsp_name,
            source_channel=ChannelType(self.source_channel),
            original_currency=Currency(self.original_currency),
            freight_amount=self.freight_amount,
            local_charges=self.local_charges,
            customs_fee=self.customs_fee,
            total_original=self.total_original,
            total_inr=self.total_inr,
            total_usd=self.total_usd,
            transit_days=self.transit_days,
            valid_until=self.valid_until,
            notes=self.notes,
        )

    @classmethod
    def from_schema(cls, quote: NormalizedQuote) -> "QuoteTable":
        return cls(
            quote_id=quote.quote_id,
            shipment_id=quote.shipment_id,
            lsp_id=quote.lsp_id,
            lsp_name=quote.lsp_name,
            source_channel=quote.source_channel.value,
            original_currency=quote.original_currency.value,
            freight_amount=quote.freight_amount,
            local_charges=quote.local_charges,
            customs_fee=quote.customs_fee,
            total_original=quote.total_original,
            total_inr=quote.total_inr,
            total_usd=quote.total_usd,
            transit_days=quote.transit_days,
            valid_until=quote.valid_until,
            notes=quote.notes,
        )


class AgentEventTable(SQLModel, table=True):
    __tablename__ = "agent_events"

    event_id: str = Field(primary_key=True)
    event_type: str = Field(index=True)
    source_agent: str
    target_agent: str
    shipment_id: str = Field(index=True)
    payload_json: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    telemetry_json: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> AgentEvent:
        return AgentEvent(
            event_id=self.event_id,
            event_type=self.event_type,
            source_agent=self.source_agent,
            target_agent=self.target_agent,
            shipment_id=self.shipment_id,
            payload=dict(self.payload_json),
            telemetry=CostTelemetry(**self.telemetry_json),
            created_at=self.created_at,
        )

    @classmethod
    def from_schema(cls, event: AgentEvent) -> "AgentEventTable":
        return cls(
            event_id=event.event_id,
            event_type=event.event_type,
            source_agent=event.source_agent,
            target_agent=event.target_agent,
            shipment_id=event.shipment_id,
            payload_json=dict(event.payload),
            telemetry_json=event.telemetry.model_dump(),
            created_at=event.created_at,
        )


class CoordinationTicketTable(SQLModel, table=True):
    __tablename__ = "coordination_tickets"

    ticket_id: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    title: str
    description: str
    created_by_agent: str
    assigned_to_agent: str
    severity: str = TicketSeverity.WARNING.value
    status: str = TicketStatus.OPEN.value
    resolution_note: Optional[str] = None
    telemetry_json: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> CoordinationTicket:
        return CoordinationTicket(
            ticket_id=self.ticket_id,
            shipment_id=self.shipment_id,
            title=self.title,
            description=self.description,
            created_by_agent=self.created_by_agent,
            assigned_to_agent=self.assigned_to_agent,
            severity=TicketSeverity(self.severity),
            status=TicketStatus(self.status),
            resolution_note=self.resolution_note,
            telemetry=CostTelemetry(**self.telemetry_json),
            created_at=self.created_at,
        )

    @classmethod
    def from_schema(cls, ticket: CoordinationTicket) -> "CoordinationTicketTable":
        return cls(
            ticket_id=ticket.ticket_id,
            shipment_id=ticket.shipment_id,
            title=ticket.title,
            description=ticket.description,
            created_by_agent=ticket.created_by_agent,
            assigned_to_agent=ticket.assigned_to_agent,
            severity=ticket.severity.value,
            status=ticket.status.value,
            resolution_note=ticket.resolution_note,
            telemetry_json=ticket.telemetry.model_dump(),
            created_at=ticket.created_at,
        )


class WorkflowMappingTable(SQLModel, table=True):
    __tablename__ = "workflow_mappings"

    company_id: str = Field(primary_key=True)
    company_name: str
    channel: str
    header_map_json: Dict[str, str] = Field(default_factory=dict, sa_column=Column(JSON))
    milestone_aliases_json: Dict[str, str] = Field(default_factory=dict, sa_column=Column(JSON))
    hit_count: int = 0

    def to_schema(self) -> CompanyWorkflowMapping:
        return CompanyWorkflowMapping(
            company_id=self.company_id,
            company_name=self.company_name,
            channel=ChannelType(self.channel),
            header_map=dict(self.header_map_json),
            milestone_aliases=dict(self.milestone_aliases_json),
            hit_count=self.hit_count,
        )

    @classmethod
    def from_schema(cls, mapping: CompanyWorkflowMapping) -> "WorkflowMappingTable":
        return cls(
            company_id=mapping.company_id,
            company_name=mapping.company_name,
            channel=mapping.channel.value,
            header_map_json=dict(mapping.header_map),
            milestone_aliases_json=dict(mapping.milestone_aliases),
            hit_count=mapping.hit_count,
        )


class QuantityConflictTable(SQLModel, table=True):
    __tablename__ = "quantity_conflicts"

    conflict_id: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    field_name: str
    value_a_json: Any = Field(sa_column=Column(JSON))
    author_a: str
    value_b_json: Any = Field(sa_column=Column(JSON))
    author_b: str
    status: str = ConflictStatus.OPEN.value
    resolution_note: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> QuantityConflict:
        return QuantityConflict(
            conflict_id=self.conflict_id,
            shipment_id=self.shipment_id,
            field_name=self.field_name,
            value_a=self.value_a_json,
            author_a=self.author_a,
            value_b=self.value_b_json,
            author_b=self.author_b,
            status=ConflictStatus(self.status),
            resolution_note=self.resolution_note,
            created_at=self.created_at,
        )

    @classmethod
    def from_schema(cls, conflict: QuantityConflict) -> "QuantityConflictTable":
        return cls(
            conflict_id=conflict.conflict_id,
            shipment_id=conflict.shipment_id,
            field_name=conflict.field_name,
            value_a_json=conflict.value_a,
            author_a=conflict.author_a,
            value_b_json=conflict.value_b,
            author_b=conflict.author_b,
            status=conflict.status.value,
            resolution_note=conflict.resolution_note,
            created_at=conflict.created_at,
        )


class QuoteLockTable(SQLModel, table=True):
    __tablename__ = "quote_locks"

    quote_id: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    lsp_id: str
    locked_total_inr: float
    inclusions_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    locked_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> QuoteLockRecord:
        return QuoteLockRecord(
            quote_id=self.quote_id,
            shipment_id=self.shipment_id,
            lsp_id=self.lsp_id,
            locked_total_inr=self.locked_total_inr,
            inclusions=list(self.inclusions_json),
            locked_at=self.locked_at,
        )

    @classmethod
    def from_schema(cls, lock: QuoteLockRecord) -> "QuoteLockTable":
        return cls(
            quote_id=lock.quote_id,
            shipment_id=lock.shipment_id,
            lsp_id=lock.lsp_id,
            locked_total_inr=lock.locked_total_inr,
            inclusions_json=list(lock.inclusions),
            locked_at=lock.locked_at,
        )


class DocumentSightReceiptTable(SQLModel, table=True):
    __tablename__ = "document_sight_receipts"

    doc_id: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    doc_type: str
    version: int = 1
    sight_status: str = DocumentSightStatus.PRIVATE.value
    shared_with_roles_json: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    sighted_by: Optional[str] = None
    sighted_at: Optional[datetime] = None

    def to_schema(self) -> DocumentSightReceipt:
        return DocumentSightReceipt(
            doc_id=self.doc_id,
            shipment_id=self.shipment_id,
            doc_type=self.doc_type,
            version=self.version,
            sight_status=DocumentSightStatus(self.sight_status),
            shared_with_roles=[LensRole(r) for r in self.shared_with_roles_json],
            sighted_by=self.sighted_by,
            sighted_at=self.sighted_at,
        )

    @classmethod
    def from_schema(cls, receipt: DocumentSightReceipt) -> "DocumentSightReceiptTable":
        return cls(
            doc_id=receipt.doc_id,
            shipment_id=receipt.shipment_id,
            doc_type=receipt.doc_type,
            version=receipt.version,
            sight_status=receipt.sight_status.value,
            shared_with_roles_json=[r.value for r in receipt.shared_with_roles],
            sighted_by=receipt.sighted_by,
            sighted_at=receipt.sighted_at,
        )


class GuestTokenTable(SQLModel, table=True):
    __tablename__ = "guest_tokens"

    token: str = Field(primary_key=True)
    shipment_id: str = Field(index=True)
    lens: str
    label: str
    revoked: bool = False
    expires_at: datetime

    def to_schema(self) -> GuestTokenInfo:
        return GuestTokenInfo(
            token=self.token,
            shipment_id=self.shipment_id,
            lens=LensRole(self.lens),
            label=self.label,
            revoked=self.revoked,
            expires_at=self.expires_at,
        )

    @classmethod
    def from_schema(cls, info: GuestTokenInfo) -> "GuestTokenTable":
        return cls(
            token=info.token,
            shipment_id=info.shipment_id,
            lens=info.lens.value,
            label=info.label,
            revoked=info.revoked,
            expires_at=info.expires_at,
        )


class GuestTallyTable(SQLModel, table=True):
    __tablename__ = "guest_tallies"

    tally_id: str = Field(primary_key=True)
    token: str = Field(index=True)
    shipment_id: str = Field(index=True)
    lens: str
    vehicle_no: Optional[str] = None
    package_count: int
    condition: str = "good"
    notes: Optional[str] = None
    client_seq_id: Optional[str] = Field(default=None, index=True)
    captured_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserCurrencySettingsTable(SQLModel, table=True):
    __tablename__ = "user_currency_settings"

    user_id: str = Field(primary_key=True)
    default_currency: str = Currency.INR.value
    fx_rates_to_inr_json: Dict[str, float] = Field(default_factory=dict, sa_column=Column(JSON))
    fx_source: str = "deterministic_fallback"
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    def to_schema(self) -> UserCurrencySettings:
        return UserCurrencySettings(
            user_id=self.user_id,
            default_currency=Currency(self.default_currency),
            fx_rates_to_inr=dict(self.fx_rates_to_inr_json),
            fx_source=self.fx_source,
            updated_at=self.updated_at,
        )
