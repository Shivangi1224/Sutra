import { RefreshCw, Server } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { CURRENCY_META } from "../data/seed";
import type { Currency } from "../types/sutra";

export function SettingsPage() {
  const { currency, setCurrency, fxRates, fxSource, backendLive } = useWorkspace();
  const currencies: Currency[] = ["INR", "USD", "EUR", "AED", "GBP", "SGD"];

  return (
    <div className="mx-auto max-w-[920px] space-y-5">
      <div>
        <h1 className="font-display text-4xl leading-none text-ink tracking-tight">
          Settings
        </h1>
        <p className="mt-1.5 text-xs text-muted-light">
          Live foreign exchange default currency and workspace backend status.
        </p>
      </div>

      <div className="rounded-2xl border border-border-light bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-ink">
              Default comparison currency
            </h2>
            <p className="text-xs text-muted-light">
              All partner quotes and variance baselines convert to this currency
              automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void setCurrency(currency, true)}
            className="sutra-press inline-flex items-center gap-1.5 rounded-xl border border-border-light px-3.5 py-2 text-xs font-semibold text-ink hover:bg-ivory"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh FX rates
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {currencies.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => void setCurrency(c)}
              className={`sutra-press rounded-xl border px-4 py-2 font-mono text-xs font-semibold ${
                currency === c
                  ? "border-ink bg-ink text-ivory"
                  : "border-border-light bg-ivory-surface text-ink hover:bg-ivory"
              }`}
            >
              {CURRENCY_META[c].chip}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
          {currencies.map((c) => (
            <div
              key={c}
              className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5"
            >
              <p className="font-mono text-[11px] text-muted-light">1 {c} → INR</p>
              <p className="mt-0.5 font-mono text-base font-bold text-ink">
                ₹{(fxRates[c] ?? 1).toFixed(2)}
              </p>
            </div>
          ))}
        </div>
        <p className="font-mono text-[11px] text-muted-light">
          FX source: {fxSource}
        </p>
      </div>

      <div className="rounded-2xl border border-border-light bg-white p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-midnight text-zari">
            <Server className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink">
              FastAPI backend (`anuj-devspace/logithon`)
            </h2>
            <p className="text-xs text-muted-light">
              {backendLive
                ? "Connected to live FastAPI server on /api"
                : "Running on seeded workspace state (start FastAPI on :8000 for live SQLite persistence)"}
            </p>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            backendLive
              ? "bg-verified/15 text-[#0B6D5E]"
              : "bg-zari/20 text-[#9B6B08]"
          }`}
        >
          {backendLive ? "Connected" : "Seed fallback"}
        </span>
      </div>
    </div>
  );
}
