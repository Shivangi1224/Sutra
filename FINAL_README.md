# Sutra × Logithon — Ambient Agentic Connectivity & Cargo Passport Platform (PS 1)

> **LogiTHON 3.0 — Problem Statement 1** (Softlink Global × MSSIDC × Atharva University Mumbai)  
> *MSME exporters do not fail at shipping because they cannot find a truck. They fail because five companies never share one version of the truth, and the exporter becomes the API.*

Built to complement **Softlink Global's** product ecosystem (**XportPRO** for MSME exporters + **Logi-Sys / Live IMPEX / LogiTRACK / LogiBRAIN** for logistics service providers) without forcing any company to abandon its existing tools.

---

## 1. Core Thesis: Don't Force Migration — Bend to Their Workflow + Protect the Cargo Passport

1. **Ambient "Zero-Switch" Integration:**
   - Exporters work in an **XportPRO-style Collaborative Workspace**.
   - Enterprise LSPs sync via **Softlink Logi-Sys JSON/CSV/Webhook adapters**.
   - Small transporters, CHAs, and warehouses reply via **WhatsApp Cloud API, Gmail/Email, Excel, or a 1-tap Magic Link (`/g/:token`)**—and **`WorkflowMappingStore`** learns each company's custom Excel headers (*"Job No"*, *"POL"*) and WhatsApp shorthand (*"leo granted"*, *"stuffed"*) once, caching them as a **`$0.000` deterministic parser** forever.
2. **Cargo Passport, Two-Key Baton & Server-Side Role Lenses:**
   - **Cargo Passport:** One canonical shipment record (`SHP-1001`). Nobody gets a private copy that can drift.
   - **Strict Role-Based Access Control (RBAC) + Lenses (`projectPassport(shipment, role)`):** Field-level server projection—Transporters receive a **minted price-free Transport Extract**, never the commercial invoice value; Buyers see only approved milestones.
   - **Two-Key Baton:** A handoff isn't complete when the sender clicks done; the next holder must accept the baton with evidence.
3. **Multi-Agent Architecture + Code-First Economics (`< $0.01–$0.03` / shipment):**
   - Small specialized workers (`IngestionWorkflowAgent`, `SmartMatchingAgent`, `NLPIntentExplainerAgent`, `MilestoneCoordinatorAgent`, `ChannelDispatchAgent`) talk via a typed **`AgentEventBus`** and emit auditable **`CoordinationTicket`** alerts.
   - Deterministic Python (Capability Graph, Finite State Machine, Pre-Customs Document Comparison, Math Invariants) **always executes first** (`>=70%` of events cost **`$0.000`**).
   - **Local Ollama (`qwen2.5:7b` + `nomic-embed-text`) on Yash's RTX 5060** runs *only* for unstructured NLP/text—100% private, zero cloud API keys, zero Wi-Fi failures.

---

## 2. Complete 8-Point Solution Map & Extra Differentiators

| # | PS-1 Requirement | How Our Platform Solves It + Winning Differentiators |
| :--- | :--- | :--- |
| **1** | **Service Provider Discovery (Capability Graph)** | **Capability Graph** (`Provider ↔ Category ↔ UN/LOCODE ↔ TradeLane ↔ HS Chapter ↔ Certifications`) + **HS-Code & Commodity Track Record** (filter by `HS 08` APEDA perishables, `HS 29/38` IMDG hazmat, `HS 30` GDP pharma; e.g., *"64 verified clearances under HS 0804 at JNPT"*) + **Quote-to-Invoice Variance Score** (*"Avg. variance: +1.8%"*) + **Standardized Surcharge Disclosure** (upfront THC, BL fee, free detention days) + **Amazon-style Side-by-Side Compare**. |
| **2** | **Digital Service Requests (1-Click RFQ + Live FX)** | **1-Click "Request Quotes" from Shipment:** Auto-fills port lane, container, weight, and HS code from `SHP-1001` and dispatches RFQs automatically via the partner's preferred channel (**Logi-Sys Webhook, Gmail API, or WhatsApp Cloud API**). Includes **Apples-to-Apples Quote Normalizer** (with **User Settings → Live FX Default Currency**) + **Quote Lock & Rate-Drift Alarm** (`409` block on post-award price hikes). |
| **3** | **Smart Partner Matching (NLP Agent + Graph Scorer)** | **Two-Stage Split:** (1) **NLP Intent-to-JSON + Why-Matched Agent** (`qwen2.5:7b`) turns natural language into structured JSON criteria and generates crisp **Why-Matched tags**; (2) **Deterministic Capability Graph & Rule Scorer** hard-disqualifies invalid lanes/HS capabilities and scores by SLA, on-time %, variance, and certs. |
| **4** | **Collaborative Shipment Workspace** | **Empty Chairs + Incoterm Translator** (`EXW`/`FOB`/`CIF` lights up exporter-owned chairs), **Two-Key Baton**, **Presentation Lens Switcher** (`Exporter`, `Transporter Phone`, `CHA`, `Admin`), and **Role-Based Access Control**. |
| **5** | **Document Connectivity & Deterministic Guardrail** | **Pure Deterministic Comparison Algorithm (`$0.000`, no LLM agent needed)** compares weights (`gross >= net`), cartons, HS codes, and `invoice_total` across Invoice, Packing List, and Shipping Bill (`DocumentGatekeeper`). Includes **Minted Price-Free Transport Extract**, **Sight Receipts** (`private → shared → sighted`), version history, and instant revocation. |
| **6** | **Status & Milestone Updates** | Strict **Finite State Machine** (`RFQ_SENT → ... → DELIVERED`), **Evidence-Gated 3-Tap Driver Ritual** (vehicle no. + carton tally, offline-capable), and **Quantity Conflict Radar** (auto-flags pickup=20 vs. warehouse=18). |
| **7** | **Communication & Notifications (Gmail + WhatsApp)** | **Real Gmail & WhatsApp Cloud API** outbound/inbound bridge, typed **`AgentEventBus`** + **`CoordinationTicket`** exceptions, **Reverse Cut-Off Clock** (IST + Indian holiday/CFS calendar), **Delay Ripple-Effect**, **Night Card** (calm summary after 8 PM), and **Chase Killer** counter. |
| **8** | **API & System Connectivity** | **Three Doors, One Result:** Softlink **Logi-Sys** idempotent webhook, schema-validated **CSV/Excel** (`WorkflowMappingStore` `$0.000` cache), **AI WhatsApp/Email Paste-to-Confirm**, and **Magic-Link Guest Seats** (`/g/:token` driver, `/c/:token` buyer). |

---

## 3. All Key USPs (What Beats the Other 19 Teams)

1. **HS-Code & Commodity Track Record + Capability Graph:** Doesn't match generic brokers—matches specialists with proven clearances on your exact HS Chapter & regulatory regime (`APEDA`, `IMDG`, `GDP`).
2. **Quote-to-Invoice Variance & Hidden-Charge Hygiene + Quote Lock:** Exposes providers who lowball freight and inflate destination THC/detention, and locks awarded quotes against silent drift.
3. **1-Click Multi-Channel RFQ Dispatch (Logi-Sys + Gmail + WhatsApp):** Click once on a shipment and RFQs go out over Gmail/WhatsApp/Webhook without copy-pasting.
4. **"Workflow-Bending" `$0.000` Cache + Live Cost Telemetry:** Learns messy company Excel/WhatsApp formats once and reuses them deterministically forever (`>=70%` events at `$0.000`).
5. **Amazon-Style Provider Comparison + Live FX Currency Settings:** Exporter sets preferred currency (`INR`, `USD`, `EUR`, `AED`) in Settings; all quotes & variances convert via live FX rates.
6. **Field-Level RBAC + Transport Extract + Conflict Radar:** Drivers never see invoice prices; warehouse vs. pickup carton discrepancies freeze dispatch automatically.
7. **Pure Deterministic Pre-Customs Guardrail:** Zero-hallucination, sub-millisecond Python check—never uses an LLM for math.
8. **100% On-Premise Local AI (Yash's RTX 5060):** Runs `qwen2.5:7b` + `nomic-embed-text` locally with zero cloud dependency on stage.

---

## 4. 4-Person Team Split (Aligned with `RULES.md`)

| Member | Role & GitHub | Owned Scope | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Shivangi** | **Frontend** (`@Shivangi1224`) | `frontend/` | Vite/React + Tailwind + shadcn/ui (built with all 6 design skills): Verified Directory (HS filters, Variance score, Amazon-style Compare), **Live FX Currency Settings**, **1-Click RFQ**, Shipment Room (Lens Switcher, Chairs, Reverse Clock, Conflict Radar, Sight Receipts, Night Card), 3-Tap Driver (`/g/:token`) & Buyer (`/c/:token`) views, Connectivity & Telemetry Drawer. |
| **Yash** | **Agentic + Local AI** (`@YashKirpalani`) — **RTX 5060 Host** | `backend/agents/`, `backend/bus/`, `backend/adapters/` | Ollama (`qwen2.5:7b` + `nomic-embed-text`) LAN host, **Agent-to-Agent `AgentEventBus`**, **NLP Intent-to-JSON + Why-Matched Agent**, `WorkflowMappingStore`, WhatsApp Hinglish Paste-to-Confirm, Delay Ripple-Effect, Logi-Sys adapter, Cost Telemetry. |
| **Anuj** | **Backend Core** (`@anuj-devspace`) | `backend/db/`, `backend/data/`, `backend/core/`, `backend/routers/`, `backend/main.py` | SQLite/SQLModel DB, `SHP-1001` real seed (with HS track records & variance scores), Capability Graph API, strict FSM, **RBAC Role Lenses (`projectPassport`)**, **Deterministic Doc Guardrail**, Conflict Radar, Quote Lock, **Live FX Currency Settings API**, Magic-Link Guest endpoints. |
| **Mihir** | **Orchestrator & Integrations** (`@mihirkamat03`) | `.github/`, `RULES.md`, `docs/`, `backend/schemas/`, PR merges | Canonical Pydantic & TS contracts (`docs/frontend_types.ts`), API spec, **Gmail & WhatsApp Cloud API outbound dispatch spec/templates**, sample payloads, automated Contract/RBAC test suite & CI, 3-minute demo script & pitch. |

---

## 5. Seeded 3-Minute Demo Spine (`SHP-1001`)
* **Exporter:** ABC Textiles, Pune → **Lane:** `INNSA` → `AEJEA`, `FOB`, 1,000 Cotton T-shirts (`HS 61091000`), 20 cartons, 250 kg.
* **Partners:** Western Road Cargo (Driver: Ramesh), SafeStore CFS (Warehouse), Global Customs Assist (CHA: Meera), Mumbai Freight Solutions (Forwarder, Quote Locked), Al Noor Garments (Buyer Guest).
* **Full demo script:** See [`docs/DEMO_SCRIPT.md`](./docs/DEMO_SCRIPT.md).
