# PR #mihir — Orchestrator, Gmail/WhatsApp Integration Specs, RBAC QA & Demo Pitch (`@mihirkamat03`)

**Owned Scope:** `.github/`, `RULES.md`, `docs/`, `backend/schemas/`, PR reviews & merges

## Checklist
- [x] Canonical Pydantic schemas (`backend/schemas/sutra.py`, `lsp.py`, `common.py`) — 41 schemas verified
- [x] Synchronized TypeScript contracts (`docs/frontend_types.ts`) & API contract (`docs/API_CONTRACT.md`)
- [x] Unified `FINAL_README.md` + `docs/BACKEND_INTEGRATION.md` + `docs/DEMO_SCRIPT.md` + sample payloads (`docs/samples/`)
- [x] Automated Contract Test Suite (`docs/test_contracts.py` — 6/6 passing) & GitHub CI (`.github/workflows/ci.yml`)
- [ ] **Gmail SMTP & WhatsApp Cloud API Payload Templates & Setup Guide (`docs/CHANNEL_SETUP.md`):** Exact curl/env setup and message templates for 1-click RFQ & Magic-Link dispatch.
- [ ] **End-to-End Integration & RBAC Smoke Test (`docs/e2e_smoke.py`):** Script hitting live FastAPI endpoints (`SHP-1001`, Role Lens price-stripping check, Quote Lock `409`, Conflict Radar, Guest Revoke `403`, Live FX) once Anuj & Yash merge.
- [ ] **Review & Merge PR #10 (`anuj`), PR #11 (`yash`), PR #12 (`shivangi`)** and run final stage demo rehearsal.
