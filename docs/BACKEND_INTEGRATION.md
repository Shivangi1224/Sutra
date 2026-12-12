# Refined Backend & Agentic Architecture Guide

This document is the unified backend engineering reference for **Anuj (`@anuj-devspace` — Backend Core)**, **Yash (`@YashKirpalani` — Agentic + Local AI on RTX 5060)**, and **Mihir (`@mihirkamat03` — Orchestrator & Contracts)**, aligned with [`RULES.md`](./RULES.md), [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md), and [`FINAL_README.md`](./FINAL_README.md).

---

## 1. Architecture: Multi-Agent Bus + Code-First Core + Local Ollama

```text
┌────────────────────────────────────────────────────────────────────┐
│                    Frontend UI (Shivangi)                          │
│  Directory & Compare | FX Settings | Lenses | /g/:token | /c/:token│
└─────────────────────────────────┬──────────────────────────────────┘
                                  │ REST JSON (RBAC + Live FX)
┌─────────────────────────────────▼──────────────────────────────────┐
│                     FastAPI Application (Anuj)                     │
│  routers/: shipments, lsps, rfqs, documents, ingest, settings,     │
│            guest, telemetry                                        │
│  core/: state_machine.py, validators.py, lenses.py, fx_rates.py    │
│  db/: SQLite + SQLModel (SHP-1001 + HS Track Record + Variance)    │
└─────────────────┬────────────────────────────────┬─────────────────┘
                  │                                │
┌─────────────────▼────────────────┐  ┌────────────▼─────────────────┐
│  Deterministic Algorithms ($0)   │  │  Agent-to-Agent Bus (Yash)   │
│  • Capability Graph filtering    │  │  • AgentEventBus + Tickets   │
│  • HS-Chapter & Variance scoring │  │  • WorkflowMappingStore cache│
│  • Pre-Customs Doc Comparison    │  │  • NLP Intent & Why-Matched  │
│  • FSM + Conflict Radar + Lock   │  │  • WhatsApp Paste-to-Confirm │
│  • projectPassport() RBAC Lenses │  │  • Gmail/WhatsApp Dispatch   │
└──────────────────────────────────┘  └────────────┬─────────────────┘
                                                   │ HTTP (Yash LAN)
                                      ┌────────────▼─────────────────┐
                                      │ Ollama on Yash's RTX 5060    │
                                      │ qwen2.5:7b + nomic-embed-text│
                                      └──────────────────────────────┘
```

---

## 2. Core Engineering Decisions

1. **Service Provider Discovery = Capability Graph + HS Track Record + Variance Hygiene**
   - Graph nodes/edges connect `Provider ↔ ServiceCategory ↔ UN/LOCODE ↔ TradeLane ↔ HS Chapter (08/29/30/61...) ↔ Regulatory Certs (APEDA/IMDG/GDP/AEO)`.
   - Profile stores `hs_track_records` (e.g., `{"6109": 42, "0804": 64}`), `quote_variance_pct` (e.g., `1.8`), `free_detention_days`, and `surcharges_itemized` (`bool`) for Amazon-style side-by-side comparison.
2. **Smart Partner Matching = Split NLP Agent + Deterministic Graph Scorer**
   - **NLP Intent-to-JSON + Why-Matched Agent (`qwen2.5:7b`):** Converts natural language into structured `RFQDispatchRequest` JSON and writes crisp human-readable `ai_tradeoff_summary` tags.
   - **Deterministic Graph Scorer (`SmartMatchingAgent`):** Runs hard disqualifications first, then scores on SLA, on-time rate, HS track record, and quote variance—zero LLM math.
3. **1-Click RFQ Dispatch + Real Gmail & WhatsApp Cloud API Bridge**
   - `POST /api/rfqs/one-click` pulls shipment specs once and dispatches to matched LSPs over their `preferred_channel`:
     - **Gmail (`SMTP` / Gmail API):** Sends structured RFQ + reply-to shipment ref (`[SHP-1001]`).
     - **WhatsApp Cloud API (`Meta Graph API v21.0`):** Sends template RFQ/task notification + Magic Link (`/g/:token`), and receives replies at `POST /api/webhooks/whatsapp`.
     - **Logi-Sys Webhook:** Sends/receives JSON ERP payloads.
   - Falls back cleanly to simulated/logged dispatch if `SMTP_*` or `WHATSAPP_TOKEN` env vars are unset during offline stage demos.
4. **Pre-Customs Document Guardrail = Pure Deterministic Algorithm (No LLM Required)**
   - Implemented in `backend/agents/gatekeeper_agent.py` (`ExecutionMode.DETERMINISTIC`, `$0.000`): deterministic Python check of `gross >= net`, carton totals, HS codes, and `invoice_total`—blocking discrepancies with a `CoordinationTicket`.
5. **Settings — Live Foreign Exchange Default Currency**
   - `GET/PUT /api/settings/currency` stores user's `default_currency` (`INR`, `USD`, `EUR`, `AED`, `GBP`, `SGD`) and fetches live FX rates (with cached deterministic fallback so offline demos never break).
6. **Strict RBAC & Role Lenses (`projectPassport`)**
   - Every endpoint validates caller role (`exporter`, `transporter`, `customs_broker`, `freight_forwarder`, `warehouse`, `buyer_guest`, `admin`) and strips commercial pricing for `transporter`, `warehouse`, and `buyer_guest`.

---

## 3. Yash's RTX 5060 Local AI Host Setup (8GB VRAM)

```powershell
ollama pull qwen2.5:7b
ollama pull nomic-embed-text
$env:OLLAMA_HOST="0.0.0.0:11434"
ollama serve
```
Set in `backend/.env`:
```env
OLLAMA_URL=http://<yash-local-ip>:11434
OLLAMA_MODEL=qwen2.5:7b
FX_API_URL=https://open.er-api.com/v6/latest/USD
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_APP_PASSWORD=
WHATSAPP_API_URL=https://graph.facebook.com/v21.0
WHATSAPP_PHONE_ID=
WHATSAPP_TOKEN=
```
