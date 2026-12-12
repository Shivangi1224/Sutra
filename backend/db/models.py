"""SQLModel database tables and Pydantic schema converters."""

from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional
from sqlmodel import Field, JSON, Column, SQLModel

from backend.schemas.agent_bus import (
    AgentEvent,
    CompanyWorkflowMapping,
    CoordinationTicket,
    CostTelemetry,
)
from backend.schemas.common import (
    ChannelType,
    Currency,
    Incoterm,
    ServiceCategory,
    ShipmentStatus,
    TicketSeverity,
    TicketStatus,
)
from backend.schemas.lsp import LSPProfile, NormalizedQuote
from backend.schemas.shipment import CargoItem, ShipmentRecord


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
