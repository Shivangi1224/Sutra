"""SQLite/SQLModel engine configuration, session dependency, and idempotent seed loader."""

import os
from typing import Generator
from sqlmodel import Session, SQLModel, create_engine, select

from backend.data.lsp_seed import SEED_LSPS
from backend.data.seed_data import (
    SEED_EVENTS,
    SEED_QUOTES,
    SEED_SHIPMENTS,
    SEED_TICKETS,
    SEED_WORKFLOW_MAPPINGS,
)
from backend.db.models import (
    AgentEventTable,
    CoordinationTicketTable,
    LSPTable,
    QuoteTable,
    ShipmentTable,
    WorkflowMappingTable,
)

DEFAULT_DB_PATH = os.getenv("LOGITHON_DB_PATH", "logithon.db")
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
    """Idempotently populate SQLite with real trade LSPs, shipments, quotes, mappings, events, and tickets."""
    with Session(engine) as session:
        if session.exec(select(LSPTable)).first() is None:
            for lsp in SEED_LSPS:
                session.add(LSPTable.from_schema(lsp))

        if session.exec(select(ShipmentTable)).first() is None:
            for shipment in SEED_SHIPMENTS:
                session.add(ShipmentTable.from_schema(shipment))

        if session.exec(select(QuoteTable)).first() is None:
            for quote in SEED_QUOTES:
                session.add(QuoteTable.from_schema(quote))

        if session.exec(select(WorkflowMappingTable)).first() is None:
            for mapping in SEED_WORKFLOW_MAPPINGS:
                session.add(WorkflowMappingTable.from_schema(mapping))

        if session.exec(select(AgentEventTable)).first() is None:
            for event in SEED_EVENTS:
                session.add(AgentEventTable.from_schema(event))

        if session.exec(select(CoordinationTicketTable)).first() is None:
            for ticket in SEED_TICKETS:
                session.add(CoordinationTicketTable.from_schema(ticket))

        session.commit()
