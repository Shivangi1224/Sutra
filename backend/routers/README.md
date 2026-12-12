# Backend Scope (`@anuj-devspace`)
Owns:
- `backend/data/`: Real UN/LOCODE ports, HS codes, FX rates, 20 realistic LSP profiles, real sample export docs
- `backend/db/`: SQLite/SQLModel tables & seed loader
- `backend/core/`: Deterministic guardrails (`state_machine.py` already scaffolded), math/domain validators
- `backend/routers/` & `backend/main.py`: FastAPI REST endpoints matching `docs/API_CONTRACT.md`
