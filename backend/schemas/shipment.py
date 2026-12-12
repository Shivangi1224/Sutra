"""Canonical shipment, cargo, document, and milestone schemas with strict math invariants."""

import re
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from .common import ChannelType, Currency, Incoterm, ServiceCategory, ShipmentStatus

LOCODE_PATTERN = re.compile(r"^[A-Z]{2}[A-Z0-9]{3}$")
HS_CODE_PATTERN = re.compile(r"^\d{6}(\d{2})?$")


class CargoItem(BaseModel):
    description: str = Field(..., min_length=2)
    hs_code: str = Field(..., description="6 or 8 digit HS code")
    quantity: int = Field(..., gt=0)
    cartons: int = Field(..., gt=0)
    net_weight_kg: float = Field(..., gt=0)
    gross_weight_kg: float = Field(..., gt=0)
    unit_price: float = Field(..., ge=0)
    line_total: float = Field(..., ge=0)

    @field_validator("hs_code")
    @classmethod
    def validate_hs_code(cls, value: str) -> str:
        cleaned = value.replace(".", "").strip()
        if not HS_CODE_PATTERN.match(cleaned):
            raise ValueError("hs_code must be a 6 or 8 digit numeric Harmonized System code")
        return cleaned

    @model_validator(mode="after")
    def validate_item_invariants(self) -> "CargoItem":
        if self.gross_weight_kg < self.net_weight_kg:
            raise ValueError("gross_weight_kg must be >= net_weight_kg")
        expected_total = round(self.quantity * self.unit_price, 2)
        if abs(self.line_total - expected_total) > 0.05:
            raise ValueError(
                f"line_total ({self.line_total}) must equal quantity * unit_price ({expected_total})"
            )
        return self


class ShipmentCreate(BaseModel):
    exporter_name: str = Field(..., min_length=2)
    origin_locode: str = Field(..., description="5-char UN/LOCODE e.g. INNSA")
    destination_locode: str = Field(..., description="5-char UN/LOCODE e.g. DEHAM")
    incoterm: Incoterm
    currency: Currency = Currency.USD
    container_type: str = Field(..., examples=["20GP", "40HC", "LCL"])
    items: List[CargoItem] = Field(..., min_length=1)
    invoice_total: float = Field(..., gt=0)
    required_services: List[ServiceCategory] = Field(
        default_factory=lambda: [
            ServiceCategory.FREIGHT_FORWARDER,
            ServiceCategory.CUSTOMS_BROKER,
            ServiceCategory.TRANSPORTER,
        ]
    )

    @field_validator("origin_locode", "destination_locode")
    @classmethod
    def validate_locode(cls, value: str) -> str:
        code = value.strip().upper()
        if not LOCODE_PATTERN.match(code):
            raise ValueError(f"Invalid UN/LOCODE format: {value}")
        return code

    @model_validator(mode="after")
    def validate_invoice_math(self) -> "ShipmentCreate":
        if self.origin_locode == self.destination_locode:
            raise ValueError("origin_locode and destination_locode cannot be identical")
        computed = round(sum(item.line_total for item in self.items), 2)
        if abs(self.invoice_total - computed) > 0.10:
            raise ValueError(
                f"invoice_total ({self.invoice_total}) must match sum of line_total ({computed})"
            )
        return self


class ShipmentRecord(ShipmentCreate):
    shipment_id: str
    status: ShipmentStatus = ShipmentStatus.RFQ_SENT
    available_docs: List[str] = Field(default_factory=list)
    assigned_lsps: dict[str, str] = Field(default_factory=dict)


class MilestoneUpdateRequest(BaseModel):
    shipment_id: str
    target_status: ShipmentStatus
    actor_role: ServiceCategory
    source_channel: ChannelType
    notes: Optional[str] = None
    document_refs: List[str] = Field(default_factory=list)


class DocumentCheckRequest(BaseModel):
    shipment_id: str
    doc_type: str
    hs_codes: List[str]
    total_cartons: int = Field(..., gt=0)
    net_weight_kg: float = Field(..., gt=0)
    gross_weight_kg: float = Field(..., gt=0)
    invoice_total: float = Field(..., gt=0)
