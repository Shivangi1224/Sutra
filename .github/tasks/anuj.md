# PR #anuj — Backend Core, Capability Graph, RBAC Lenses & Live FX (`@anuj-devspace`)

**Owned Scope:** `backend/db/`, `backend/data/`, `backend/core/`, `backend/routers/`, `backend/main.py`  
**References:** `FINAL_README.md`, `docs/BACKEND_INTEGRATION.md`, `docs/API_CONTRACT.md`, `backend/schemas/sutra.py`, `backend/schemas/lsp.py`

## Checklist
- [ ] **Capability Graph & HS-Code Track Record Seed:** Update `lsp_seed.py` & `GET /api/lsps` with `hs_track_records` (e.g., `HS 08` APEDA, `HS 29/38` IMDG, `HS 30` GDP, `HS 6109` textiles), `quote_variance_pct`, `free_detention_days`, `surcharges_itemized`, and Capability Graph filtering with explicit disqualification reasons.
- [ ] **1-Click RFQ Dispatch (`POST /api/rfqs/one-click`):** Pull shipment details once and dispatch to top matched LSPs via Gmail/WhatsApp/Logi-Sys adapters (`OutboundDispatchReceipt`).
- [ ] **Settings — Live FX Default Currency (`GET/PUT /api/settings/currency`):** Store user's `default_currency` (`INR`, `USD`, `EUR`, `AED`) and fetch live FX rates (with deterministic fallback).
- [ ] **Strict RBAC & Role Lenses (`projectPassport(shipment, role)`):** `GET /api/shipments/{id}/lens/{role}` & `GET /api/shipments/{id}/transport-extract` — strictly omit invoice pricing for `transporter`, `warehouse`, and `buyer_guest`.
- [ ] **Pure Deterministic Pre-Customs Doc Guardrail:** Keep `DocumentGatekeeperAgent` / validation `$0.000` pure Python (zero LLM needed).
- [ ] **Conflict Radar, Quote Lock & Reverse Cut-Off Clock:** `GET/POST /api/shipments/{id}/conflicts`, `POST /api/quotes/{id}/lock` (`409 QuoteDriftAlert`), `GET /api/shipments/{id}/clock` (IST + holiday buffers).
- [ ] **Magic-Link Guest Endpoints & Immediate Revoke:** `POST/DELETE /api/guest-tokens`, `GET /api/guest/{token}`, `POST /api/guest/{token}/tally` (with `client_seq_id` idempotency).
