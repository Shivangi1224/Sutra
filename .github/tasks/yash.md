# PR #yash — Agentic Ollama (RTX 5060), Agent-to-Agent Bus & NLP Explainer (`@YashKirpalani`)

**Owned Scope:** `backend/agents/`, `backend/bus/`, `backend/adapters/`  
**References:** `FINAL_README.md`, `docs/BACKEND_INTEGRATION.md`, `docs/API_CONTRACT.md`  
**RTX 5060 Host Setup:**
```powershell
ollama pull qwen2.5:7b
ollama pull nomic-embed-text
$env:OLLAMA_HOST="0.0.0.0:11434"
ollama serve
```

## Checklist
- [ ] **Local Ollama Client (`llm_client.py`):** Wire `OLLAMA_URL` + `qwen2.5:7b` structured JSON outputs with deterministic fallback if Ollama is unreachable.
- [ ] **NLP Intent-to-JSON + Why-Matched Agent:** Add an NLP worker on top of `SmartMatchingAgent` that converts natural-language exporter requests into `RFQDispatchRequest` JSON AND generates concise **Why-Matched tags / `ai_tradeoff_summary`** (while deterministic Capability Graph & scorer own all hard filters, HS track record, variance & math).
- [ ] **Agent-to-Agent Bus (`AgentEventBus`):** Ensure small specialized agents (`IngestionWorkflowAgent`, `SmartMatchingAgent`, `NLPIntentExplainerAgent`, `MilestoneCoordinatorAgent`, `ChannelDispatchAgent`) communicate via typed `AgentEvent` and `CoordinationTicket` messages.
- [ ] **WhatsApp Hinglish Paste-to-Confirm (`POST /api/ai/paste-confirm`):** Parse raw Hinglish/WhatsApp text into `PasteConfirmProposal` chips (`requires_human_confirmation=True`).
- [ ] **Gmail & WhatsApp Cloud API Outbound/Inbound Adapter:** Dispatch 1-click RFQs/notifications via Gmail SMTP & WhatsApp Cloud API (with simulated fallback when env creds are unset) + inbound webhook parsing at `POST /api/webhooks/whatsapp`.
- [ ] **Pure Deterministic Doc Guardrail (`gatekeeper_agent.py`):** Keep weight/carton/HS/invoice comparisons 100% deterministic Python (`$0.000`, zero LLM calls).
- [ ] **`WorkflowMappingStore` & Cost Telemetry:** Cache learned Excel/WhatsApp mappings so `>=70%` of routine events run at `$0.000`.
