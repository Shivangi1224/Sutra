# Sutra × Logithon Frontend (`@Shivangi1224`)

Stack: **React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Lenis + GSAP ScrollTrigger + Radix UI**.
Contracts imported directly from `../docs/frontend_types.ts`.

## Local Development (Linked with FastAPI Backend)

Run database initialization/seeding, FastAPI backend (`:8000`), and Vite frontend (`:3000`) together with a single command:

```powershell
cd frontend
npm run all
```

Or start them separately:

1. Start the FastAPI backend from the repo root (port `8000`):
   ```powershell
   .\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8000
   ```
2. Start the frontend dev server (port `3000`, proxies `/api/*` to `127.0.0.1:8000`):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

## Routes
- `/` — Editorial Landing & Pinned `Pune → Jebel Ali` SVG Route Story (Lenis + GSAP ScrollTrigger)
- `/app` — Exporter Dispatch Home, Chase Killer Counter & Night Card Mode
- `/app/shipments/SHP-1001` — Collaborative Shipment Room (Presentation Lens Switcher, Empty Chairs + Incoterm Translator, Two-Key Baton, Reverse Cut-Off Clock, Quantity Conflict Radar, 1-Click RFQ & Quote Lock, Sight Receipts, Transport Extract, Magic-Link Guest Mint/Revoke)
- `/app/discover` — Verified LSP Discovery, HS Chapter Track Records, Capability Graph & Amazon-Style Side-by-Side Compare
- `/app/settings` — Live FX Default Currency Settings (`INR`, `USD`, `EUR`, `AED`, `GBP`, `SGD`)
- `/g/:token` — 3-Tap Offline-Capable Driver View (Hindi/English + `403` revoke handling)
- `/c/:token` — Buyer Confidence Link (price-free milestone view + `403` revoke handling)
