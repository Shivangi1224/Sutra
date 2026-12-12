# Master Rules & 4-Agent Ecosystem Protocol (`RULES.md`)

Every teammate and every Antigravity AI session **must read this file before writing or modifying any code**.

---

## 1. Problem Statement & Sponsor Alignment
- **Problem Statement 1**: Digital Logistics Service Provider Connectivity & Collaboration Platform (connecting MSME exporters with Freight Forwarders, Customs Brokers/CHAs, Transporters, Shipping Lines, and Warehouses).
- **Sponsor**: **Softlink Global** (`XportPRO` for MSME exporters + `Logi-Sys` / `Live IMPEX` / `LogiTRACK` / `LogiBRAIN` for logistics service providers).
- **Core Product Thesis**: Do **not** force companies out of their existing workflows. Build an **ambient, workflow-bending connectivity layer** that bridges **XportPRO** (exporter workspace), **Logi-Sys** (LSP ERP JSON/CSV/webhooks), and unstructured channels (**Email, WhatsApp, Excel**) with code-first AI agents.

---

## 2. Strict Role & Folder Ownership (Zero Merge Conflicts)
| Role | Owner | Allowed Edit Scope | Branch Prefix |
|---|---|---|---|
| **Orchestrator** | `@mihirkamat03` | `.github/`, `RULES.md`, `CONTRIBUTING.md`, `docs/`, `backend/schemas/`, PR merges | `chore/orchestrator-*` |
| **Agentic** | `@YashKirpalani` | `backend/agents/`, `backend/bus/`, `backend/adapters/` | `feat/agentic-*` |
| **Backend** | `@anuj-devspace` | `backend/db/`, `backend/data/`, `backend/core/`, `backend/routers/`, `backend/main.py` | `feat/backend-*` |
| **Frontend** | `@Shivangi1224` | `frontend/` | `feat/frontend-*` |

**Hard Rule:** Never directly edit files outside your owned scope. If a contract in `backend/schemas/` or `docs/API_CONTRACT.md` needs a change, post a comment or open an issue labeled `needs-orchestrator`.

---

## 3. Code-First & Accuracy Rules (Non-Negotiable)
1. **Code First, LLM Second**:
   - Deterministic parsers (regex, CSV/JSON column mappings, SQL filters, lookup tables, Finite State Machine) **must execute first**.
   - Only invoke an LLM when unstructured text or an unseen company template cannot be parsed deterministically.
2. **Zero LLM Math or Hallucinated Codes**:
   - Port codes must exist in the real **UN/LOCODE** dataset (`INNSA`, `INMUN`, `DEHAM`, etc.).
   - Currencies must be valid **ISO-4217** (`INR`, `USD`, `EUR`, etc.); Incoterms must be valid **Incoterms 2020** (`EXW`, `FOB`, `CIF`, `DDP`, etc.).
   - Math invariants enforced in Pydantic/Python: `gross_weight_kg >= net_weight_kg`, `quantity > 0`, `sum(line_items) == invoice_total`.
3. **Strict Shipment State Machine**:
   - All status updates must pass `backend/core/state_machine.py` (`RFQ_SENT -> QUOTE_ACCEPTED -> BOOKED -> CARTING -> CUSTOMS_FILED -> LEO_GRANTED -> GATE_IN -> VESSEL_SAILED -> DELIVERED`).
   - Illegal transitions (e.g., `VESSEL_SAILED` before `LEO_GRANTED`) must be **blocked in code** and emit a `CoordinationTicket` exception.
4. **Economical Tiered Inference**:
   - Log every event's `execution_mode` (`deterministic` vs `llm_fast` vs `llm_reasoning`), `tokens_used`, and `estimated_cost_usd` via `backend/schemas/agent_bus.py`.
   - Target: **>=70% of routine events cost `$0.000`**; newly learned company column/message mappings must be cached as deterministic rules for future reuse.
5. **Real Data Only**:
   - Never use dummy names like `"Company A"`, `"Port X"`, or `"Test Item"`. Use realistic Indian MSME export lanes, real HS codes, real UN/LOCODE ports, real FX rates, and realistic LSP profiles.

---

## 4. How the 4 Antigravity Agents Communicate (GitHub `gh` Protocol)
Each Antigravity session uses `gh` CLI to read tasks, signal handoffs, and unblock teammates:

- **Check your queue**:
  `gh issue list -R anuj-devspace/Logithon --state open`
- **Read a ticket before coding**:
  `gh issue view <NUMBER> -R anuj-devspace/Logithon`
- **Hand off work to another agent** (comment on their issue OR create a handoff issue):
  - Need Backend endpoint/DB change → label `needs-backend`
  - Need Agentic parser/matching logic → label `needs-agentic`
  - Need Frontend UI screen/component → label `needs-frontend`
  - Need Schema/API contract change or PR merge → label `needs-orchestrator`
- **Every handoff comment must include**:
  1. Exact endpoint / schema / branch name
  2. Sample JSON request & response
  3. Any strict rules or edge cases the receiving agent must honor
