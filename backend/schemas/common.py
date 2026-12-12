"""Shared enumerations across Backend, Agentic, and Frontend contracts."""

from enum import Enum


class ServiceCategory(str, Enum):
    FREIGHT_FORWARDER = "freight_forwarder"
    CUSTOMS_BROKER = "customs_broker"
    TRANSPORTER = "transporter"
    SHIPPING_LINE = "shipping_line"
    WAREHOUSE = "warehouse"


class Incoterm(str, Enum):
    EXW = "EXW"
    FCA = "FCA"
    FAS = "FAS"
    FOB = "FOB"
    CFR = "CFR"
    CIF = "CIF"
    CPT = "CPT"
    CIP = "CIP"
    DAP = "DAP"
    DPU = "DPU"
    DDP = "DDP"


class Currency(str, Enum):
    INR = "INR"
    USD = "USD"
    EUR = "EUR"
    AED = "AED"
    GBP = "GBP"
    SGD = "SGD"


class ChannelType(str, Enum):
    XPORTPRO = "xportpro"
    LOGISYS_WEBHOOK = "logisys_webhook"
    LOGISYS_CSV = "logisys_csv"
    EMAIL = "email"
    WHATSAPP = "whatsapp"
    MAGIC_LINK = "magic_link"


class ShipmentStatus(str, Enum):
    RFQ_SENT = "RFQ_SENT"
    QUOTE_ACCEPTED = "QUOTE_ACCEPTED"
    BOOKED = "BOOKED"
    CARTING = "CARTING"
    CUSTOMS_FILED = "CUSTOMS_FILED"
    LEO_GRANTED = "LEO_GRANTED"
    GATE_IN = "GATE_IN"
    VESSEL_SAILED = "VESSEL_SAILED"
    DELIVERED = "DELIVERED"


class ExecutionMode(str, Enum):
    DETERMINISTIC = "deterministic"
    LLM_FAST = "llm_fast"
    LLM_REASONING = "llm_reasoning"


class TicketSeverity(str, Enum):
    INFO = "info"
    WARNING = "warning"
    BLOCKING = "blocking"


class TicketStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    ESCALATED = "escalated"


class LensRole(str, Enum):
    EXPORTER = "exporter"
    TRANSPORTER = "transporter"
    CUSTOMS_BROKER = "customs_broker"
    FREIGHT_FORWARDER = "freight_forwarder"
    WAREHOUSE = "warehouse"
    BUYER_GUEST = "buyer_guest"
    ADMIN = "admin"


class DocumentSightStatus(str, Enum):
    PRIVATE = "private"
    SHARED = "shared"
    SIGHTED = "sighted"
    SUPERSEDED = "superseded"


class ConflictStatus(str, Enum):
    OPEN = "open"
    RESOLVED_BY_EDIT = "resolved_by_edit"
    RESOLVED_BY_SHORT_SHIP = "resolved_by_short_ship"
    WAIVED = "waived"


class BatonStatus(str, Enum):
    EMPTY = "empty"
    OFFERED = "offered"
    ACCEPTED = "accepted"
    RELEASED = "released"
