"""FastAPI entrypoint for the Logithon Digital LSP Connectivity & Collaboration Platform."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.db.database import create_db_and_tables, seed_database
from backend.routers import (
    documents,
    guest,
    ingest,
    lsps,
    reference,
    rfqs,
    settings,
    shipments,
    sutra,
    telemetry,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    create_db_and_tables()
    seed_database()
    yield


app = FastAPI(
    title="Logithon — Digital LSP Connectivity & Collaboration API",
    version="0.1.0",
    description="Code-first backend for XportPRO <-> Logi-Sys / ambient LSP collaboration.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(shipments.router)
app.include_router(lsps.router)
app.include_router(rfqs.router)
app.include_router(ingest.router)
app.include_router(documents.router)
app.include_router(sutra.router)
app.include_router(guest.router)
app.include_router(settings.router)
app.include_router(telemetry.router)
app.include_router(reference.router)
