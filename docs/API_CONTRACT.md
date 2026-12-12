# API Contract (`docs/API_CONTRACT.md`)

All endpoints live under FastAPI (`/api/...`) and use exact Pydantic models from `backend/schemas/`.
Owned by **Orchestrator (`@mihirkamat03`)**. To request a change, open an issue with `needs-orchestrator`.

## 1. Shipments & Collaborative Workspace (Backend + Frontend)
- `GET /api/health` -> `{"status": "ok"}`
- `GET /api/shipments` -> `List[ShipmentRecord]`
- `POST /api/shipments` (body: `ShipmentCreate`) -> `ShipmentRecord`
- `GET /api/shipments/{shipment_id}` -> `ShipmentRecord`
- `POST /api/shipments/{shipment_id}/milestones` (body: `MilestoneUpdateRequest`) -> updates via `validate_transition()`, returns updated `ShipmentRecord` or `422` + creates `CoordinationTicket`

## 2. Verified LSP Discovery & Quotes (Backend + Agentic + Frontend)
- `GET /api/lsps?origin=INNSA&destination=DEHAM&category=freight_forwarder` -> `List[LSPProfile]`
- `POST /api/match` (body: `RFQDispatchRequest`) -> `List[PartnerMatchResult]`
- `GET /api/shipments/{shipment_id}/quotes` -> `List[NormalizedQuote]`

## 3. Ambient Channel Ingestion & Softlink Adapters (Agentic + Frontend)
- `POST /api/ingest/channel` (body: `ChannelIngestRequest`) -> parses Email / WhatsApp / Logi-Sys webhook / CSV row deterministically first (LLM fallback only if unseen format), emits `AgentEvent` & returns structured result + `CostTelemetry`
- `GET /api/adapters/logisys/export/{shipment_id}` -> returns Softlink Logi-Sys compatible JSON/CSV payload

## 4. Document Gatekeeper (Agentic + Backend)
- `POST /api/documents/verify` (body: `DocumentCheckRequest`) -> verifies HS codes, weights, carton count, and invoice math against `ShipmentRecord`, emits `CoordinationTicket` if discrepancy found

## 5. Agent-to-Agent Bus & Cost Telemetry (Agentic + Frontend)
- `GET /api/events?shipment_id=...` -> `List[AgentEvent]`
- `GET /api/tickets?shipment_id=...` -> `List[CoordinationTicket]`
- `GET /api/telemetry/summary` -> `{ "total_events": int, "deterministic_pct": float, "total_cost_usd": float }`
