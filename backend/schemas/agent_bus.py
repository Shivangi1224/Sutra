"""Schemas for Agent-to-Agent Event Bus, Coordination Tickets, Workflow Mappings & Cost Telemetry."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field

from .common import ChannelType, ExecutionMode, TicketSeverity, TicketStatus


class CostTelemetry(BaseModel):
    execution_mode: ExecutionMode
    model_name: str = "none"
    tokens_in: int = Field(0, ge=0)
    tokens_out: int = Field(0, ge=0)
    estimated_cost_usd: float = Field(0.0, ge=0.0)
    rule_hit: Optional[str] = None


class AgentEvent(BaseModel):
    event_id: str
    event_type: str
    source_agent: str
    target_agent: str
    shipment_id: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    telemetry: CostTelemetry
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CoordinationTicket(BaseModel):
    ticket_id: str
    shipment_id: str
    title: str
    description: str
    created_by_agent: str
    assigned_to_agent: str
    severity: TicketSeverity = TicketSeverity.WARNING
    status: TicketStatus = TicketStatus.OPEN
    resolution_note: Optional[str] = None
    telemetry: CostTelemetry
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CompanyWorkflowMapping(BaseModel):
    company_id: str
    company_name: str
    channel: ChannelType
    header_map: Dict[str, str] = Field(default_factory=dict)
    milestone_aliases: Dict[str, str] = Field(default_factory=dict)
    hit_count: int = Field(0, ge=0)


class ChannelIngestRequest(BaseModel):
    company_id: str
    shipment_id: Optional[str] = None
    channel: ChannelType
    raw_text: Optional[str] = None
    raw_payload: Optional[Dict[str, Any]] = None
