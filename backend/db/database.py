"""SQLite/SQLModel engine configuration, session dependency, and idempotent seed loader."""

import os
from typing import Generator
from sqlmodel import Session, SQLModel, create_engine, select

from backend.data.lsp_seed import SEED_LSPS
from backend.data.seed_data import (
    SEED_CONFLICTS,
    SEED_EVENTS,
    SEED_QUOTES,
    SEED_SHIPMENTS,
    SEED_SIGHT_RECEIPTS,
    SEED_TICKETS,
    SEED_WORKFLOW_MAPPINGS,
)
from backend.data.trade_reference import FX_RATES_TO_INR
from backend.db.models import (
    AgentEventTable,
    CoordinationTicketTable,
    DocumentSightReceiptTable,
    LSPTable,
    QuantityConflictTable,
    QuoteTable,
    ShipmentTable,
    UserCurrencySettingsTable,
    WorkflowMappingTable,
)

DEFAULT_DB_PATH = os.getenv("LOGITHON_DB_PATH", "/tmp/logithon.db" if os.getenv("VERCEL") else "logithon.db")
DATABASE_URL = f"sqlite:///{DEFAULT_DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"check_same_thread": False},
)


def create_db_and_tables() -> None:
    """Create all SQLite tables if they do not exist."""
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    """Yield a SQLModel session for FastAPI dependency injection."""
    with Session(engine) as session:
        yield session


def seed_database() -> None:
    """Idempotently populate SQLite with real trade LSPs, SHP-1001, quotes, conflicts, docs, events, and tickets."""
    with Session(engine) as session:
        existing_lsp_ids = {row.lsp_id for row in session.exec(select(LSPTable)).all()}
        for lsp in SEED_LSPS:
            if lsp.lsp_id not in existing_lsp_ids:
                session.add(LSPTable.from_schema(lsp))
            elif lsp.lsp_id == "LSP-CHA-001":
                existing = session.get(LSPTable, "LSP-CHA-001")
                if existing is not None and "0804" not in existing.hs_track_records_json:
                    existing.supported_locodes_json = list(lsp.supported_locodes)
                    existing.cargo_specialties_json = list(lsp.cargo_specialties)
                    existing.certifications_json = list(lsp.certifications)
                    existing.hs_track_records_json = dict(lsp.hs_track_records)
                    session.add(existing)

        if session.exec(select(ShipmentTable)).first() is None:
            for shipment in SEED_SHIPMENTS:
                session.add(ShipmentTable.from_schema(shipment))

        if session.exec(select(QuoteTable)).first() is None:
            for quote in SEED_QUOTES:
                session.add(QuoteTable.from_schema(quote))

        if session.exec(select(WorkflowMappingTable)).first() is None:
            for mapping in SEED_WORKFLOW_MAPPINGS:
                session.add(WorkflowMappingTable.from_schema(mapping))

        if session.exec(select(QuantityConflictTable)).first() is None:
            for conflict in SEED_CONFLICTS:
                session.add(QuantityConflictTable.from_schema(conflict))

        if session.exec(select(DocumentSightReceiptTable)).first() is None:
            for receipt in SEED_SIGHT_RECEIPTS:
                session.add(DocumentSightReceiptTable.from_schema(receipt))

        if session.exec(select(AgentEventTable)).first() is None:
            for event in SEED_EVENTS:
                session.add(AgentEventTable.from_schema(event))

        if session.exec(select(CoordinationTicketTable)).first() is None:
            for ticket in SEED_TICKETS:
                session.add(CoordinationTicketTable.from_schema(ticket))

        if session.get(UserCurrencySettingsTable, "default_exporter") is None:
            session.add(
                UserCurrencySettingsTable(
                    user_id="default_exporter",
                    default_currency="INR",
                    fx_rates_to_inr_json={c.value: r for c, r in FX_RATES_TO_INR.items()},
                    fx_source="deterministic_fallback",
                )
            )

        session.commit()
