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
- `POST /api/match` (body: `RFQDispatchRequest`) -> `List[PartnerMatchResult]` (includes `ai_tradeoff_summary` Why-Matched tags)
- `POST /api/match/nlp` (body: `{ "query": str, "shipment_id": str, "hs_chapter": str? }`) -> `{ "parsed_rfq", "telemetry", "matches" }`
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

## 6. Sutra Cargo Passport, Lenses, Conflict Radar & Guest Seats (Backend + Agentic + Frontend)
All schemas live in `backend/schemas/sutra.py`.
- `GET /api/shipments/{shipment_id}/lens/{role}` -> returns role-projected Cargo Passport (`LensRole`; omits commercial pricing for `transporter` / `warehouse` / `buyer_guest`)
- `GET /api/shipments/{shipment_id}/transport-extract` -> `TransportExtract` (minted price-free pickup brief)
- `GET /api/shipments/{shipment_id}/clock` -> `List[ReverseClockStep]` (backward IST schedule from port cutoff + holiday buffers)
- `GET /api/shipments/{shipment_id}/conflicts` -> `List[QuantityConflict]`
- `POST /api/conflicts/{conflict_id}/resolve` (body: `ConflictResolveRequest`) -> resolves conflict (edit, short-ship, waive)
- `POST /api/quotes/{quote_id}/lock` -> `QuoteLockRecord` (locks accepted quote; subsequent price edits return `409` + `QuoteDriftAlert`)
- `POST /api/documents/{doc_id}/sight` -> `DocumentSightReceipt` (marks document `SIGHTED` by role)
- `POST /api/guest-tokens` (body: `GuestTokenCreate`) -> `GuestTokenInfo`
- `DELETE /api/guest-tokens/{token}` -> immediate access revocation
- `GET /api/guest/{token}` -> scoped view for driver (`/g/:token`) or buyer (`/c/:token`), returns `403` if revoked
- `POST /api/guest/{token}/tally` (body: `GuestTallyUpdate`) -> idempotent 3-tap driver/warehouse tally (triggers Conflict Radar if count mismatches)
- `POST /api/ai/paste-confirm` -> `PasteConfirmProposal` (Ollama `qwen2.5:7b` extracts WhatsApp/Hinglish text into confirmable chips without auto-writing)
- `GET /api/settings/currency` & `PUT /api/settings/currency` -> `UserCurrencySettings` (live FX rates with deterministic fallback)
- `POST /api/rfqs/one-click` (body: `OneClickRFQRequest`) -> `List[OutboundDispatchReceipt]` (1-click auto-dispatch over Gmail SMTP/API, WhatsApp Cloud API, & Logi-Sys webhook)
- `POST /api/webhooks/whatsapp` -> inbound WhatsApp Cloud API webhook bridged to `IngestionWorkflowAgent`
