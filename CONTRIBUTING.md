# Contributing Guide — Logithon (PS 1)

## 1. Team & Role Ownership
| Role | GitHub Handle | Owned Directories |
|---|---|---|
| **Orchestrator** | `@mihirkamat03` | `.github/`, `RULES.md`, `CONTRIBUTING.md`, `docs/`, `backend/schemas/`, PR reviews & merges |
| **Agentic** | `@YashKirpalani` | `backend/agents/`, `backend/bus/`, `backend/adapters/` |
| **Backend** | `@anuj-devspace` | `backend/db/`, `backend/data/`, `backend/core/`, `backend/routers/`, `backend/main.py` |
| **Frontend** | `@Shivangi1224` | `frontend/` |

## 2. Branch & PR Rules
1. **Never push directly to `main`** during feature development.
2. Create a branch from `main` for every ticket:
   * `feat/agentic-<topic>`
   * `feat/backend-<topic>`
   * `feat/frontend-<topic>`
   * `chore/orchestrator-<topic>`
3. Only edit files inside your owned directories. If you need a change in `backend/schemas/` or another role's folder, **open or comment on a GitHub Issue** with the appropriate `needs-*` label (`needs-orchestrator`, `needs-backend`, `needs-agentic`, `needs-frontend`).
4. Every PR must reference an Issue (`Closes #<issue_number>`) and pass validation/tests before `@mihirkamat03` merges it.
