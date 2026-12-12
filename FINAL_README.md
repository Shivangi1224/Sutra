# Sutra (LogiBridge) — Digital Logistics Service Provider Connectivity & Collaboration Platform

> **LogiTHON 3.0 — Problem Statement 1** (Softlink Global × MSSIDC × Atharva University Mumbai)  
> *MSME exporters do not fail at shipping because they cannot find a truck. They fail because five companies never share one version of the truth, and the exporter becomes the API.*

---

## 1. Core Thesis: The Cargo Passport & Baton
Instead of building another heavy ERP or a generic 12-card dashboard, **Sutra** is an **ambient, zero-trust connectivity layer** that bridges **XportPRO** (MSME exporter), **Logi-Sys** (LSP ERP JSON/CSV/webhooks), and unstructured channels (**WhatsApp, Email, Excel**) using **code-first local AI on Yash's RTX 5060 (Ollama)**.

* **Cargo Passport:** One canonical shipment record (`SHP-1001`). Nobody gets a private copy that can drift.
* **Role Lenses (`projectPassport(shipment, role)`):** Server-side field-level privacy. The transporter sees pickup/packages/weight + a **minted price-free Transport Extract**—never the commercial invoice value.
* **Two-Key Baton:** A handoff isn't complete when the sender says so; the next holder must accept the baton with evidence.
* **Code-First, Local-AI Second:** Deterministic rules, UN/LOCODE validation, and the Finite State Machine run first (`>=70%` of events cost `$0.000`). Local Ollama (`qwen2.5:7b` + `nomic-embed-text`) handles unstructured Hinglish WhatsApp parsing, semantic partner matching, and quote normalization—100% private and offline-ready.

---

## 2. Alignment with All 8 PS-1 Expected Solutions + Our Winning Edge

| # | Official PS-1 Requirement | What We Built Differently (The Winning Edge) |
| :--- | :--- | :--- |
| **1** | **Service Provider Discovery** | Verified capability directory (CHA license, AEO, reefer/hazmat) + live lane health (`on_time_pct`, `avg_turnaround_hrs`), not fake 5-star reviews. |
| **2** | **Digital Service Requests (RFQ)** | 1-click RFQ from shipment/invoice + **Quote Lock & Rate-Drift Alarm** (prevents silent price changes after acceptance) + **Apples-to-Apples Landed Cost Normalizer**. |
| **3** | **Smart Partner Matching** | Hybrid engine: deterministic hard compliance filters (lane, cargo, capacity) + local AI (`qwen2.5:7b` + `nomic-embed-text`) for natural-language intent & explainable "Why Matched" tags. |
| **4** | **Collaborative Shipment Workspace** | **Empty Chairs & Incoterm Translator** (EXW/FOB/CIF lights up which roles the exporter owns) + **Presentation Lens Switcher** (`Exporter`, `Transporter Phone`, `CHA`, `Admin`). |
| **5** | **Document Connectivity** | **Minted Price-Free Transport Extract** for drivers, **Sight Receipts** (uploaded → shared → *sighted* by broker), version history, and immediate access revocation. |
| **6** | **Status & Milestone Updates** | **Evidence-Gated Milestones** (vehicle no. + carton tally), **3-Tap Driver Ritual** (offline-capable), and **Quantity Conflict Radar** (auto-flags when pickup=20 vs. warehouse=18). |
| **7** | **Communication & Notifications** | **Reverse Cut-Off Clock** (plans backward from port deadline in IST + Indian holiday/CFS calendar), **Delay Ripple-Effect**, **Night Card** (calm 1-sentence summary after 8 PM), and **Chase Killer** counter. |
| **8** | **API & System Connectivity** | **Three Doors, One Result:** Idempotent REST/Webhook API (Logi-Sys simulation), schema-validated CSV/Excel import, and **AI WhatsApp/Email Paste-to-Confirm** + **Magic-Link Guest Seats** (`/g/:token` for drivers, `/c/:token` for overseas buyers). |

---

## 3. 4-Person Team Split (Aligned with `RULES.md`)

| Member | Role & GitHub | Owned Scope | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Mihir** | **Orchestrator** (`@mihirkamat03`) | `.github/`, `RULES.md`, `docs/`, `backend/schemas/`, PR merges | API contracts, GitHub board coordination, PR reviews, final demo spine & pitch. |
| **Yash** | **Agentic + Local AI** (`@YashKirpalani`) — **RTX 5060 Host** | `backend/agents/`, `backend/bus/`, `backend/adapters/` | Ollama (`qwen2.5:7b` + `nomic-embed-text`) on LAN (`OLLAMA_HOST=0.0.0.0`), WhatsApp/Hinglish paste-to-confirm, Smart Partner Matching, Delay Ripple-Effect, Logi-Sys adapter. |
| **Anuj** | **Backend Core** (`@anuj-devspace`) | `backend/db/`, `backend/data/`, `backend/core/`, `backend/routers/`, `backend/main.py` | SQLite/SQLModel schema, `SHP-1001` real seed data, strict State Machine, Role Lenses (`projectPassport`), Conflict Radar, Quote Lock, CSV & idempotent API endpoints. |
| **Shivangi** | **Frontend** (`@Shivangi1224`) | `frontend/` | React + Vite + Tailwind + shadcn/ui: Discovery & RFQs, Shipment Room (Chairs, Baton, Reverse Clock, Conflict Radar, Sight Receipts, Night Card), Lens Switcher, 3-Tap Driver View, Magic-Link Guest Views, Connectivity Hub. |

---

## 4. Local AI & LAN Setup (Yash's RTX 5060 — 8GB VRAM)

```powershell
# On Yash's laptop (RTX 5060):
ollama pull qwen2.5:7b
ollama pull nomic-embed-text

# Expose Ollama & FastAPI on local hotspot/LAN for all 4 teammates:
$env:OLLAMA_HOST="0.0.0.0:11434"
ollama serve
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

---

## 5. The 3-Minute Demo Spine (`SHP-1001`: ABC Textiles, Pune → JNPT → Jebel Ali)
1. **Night Card & Chairs:** Open `SHP-1001`—see the Chase Killer count, Reverse Cut-Off Clock, and who holds the baton.
2. **Lens Switcher & Conflict Radar:** Switch to **Driver Phone (3-tap tally: 20 cartons)** → switch to **Warehouse (inward: 18 cartons)** → **Conflict Radar** fires automatically.
3. **Role Lenses & Sight Receipt:** Show that the Driver sees a **price-free Transport Extract** (never the invoice), while the **CHA** must click *Sight Receipt* on the Commercial Invoice.
4. **Quote Lock & Rate Drift:** Trigger a rate-drift attempt from the forwarder; show the system blocking silent price changes.
5. **WhatsApp AI Bridge (Yash's RTX 5060):** Paste a messy Hinglish update (*"Bhai truck MH04-AB-1234 stuck at Panvel toll, 6 hr jam"*) → `qwen2.5:7b` proposes structured chips → confirm → **Delay Ripple-Effect** alerts downstream Vessel Cut-Off.
6. **Connectivity & Guest Links:** Show the **Logi-Sys Webhook / CSV Import** + **Buyer Confidence Link (`/c/:token`)** + **Immediate Revoke**.
