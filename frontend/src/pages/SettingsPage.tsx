import { useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import type { Currency } from "@contracts/frontend_types";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  SUPPORTED_CURRENCIES,
  convertCurrency,
  formatIstDateTime,
  formatMoney,
} from "../lib/fx";
import { StatusPill } from "../components/StatusPill";

const CURRENCY_LABELS: Record<Currency, { name: string; country: string }> = {
  INR: { name: "Indian Rupee", country: "India (Base Ledger)" },
  USD: { name: "US Dollar", country: "Global Ocean Freight" },
  EUR: { name: "Euro", country: "EU Import / Hamburg" },
  AED: { name: "UAE Dirham", country: "Jebel Ali / GCC" },
  GBP: { name: "British Pound", country: "UK / Felixstowe" },
  SGD: { name: "Singapore Dollar", country: "PSA / ASEAN Hub" },
};

export function SettingsPage() {
  const { state, actions } = useWorkspace();
  const { currencySettings, isLoadingSettings } = state;
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSelect = async (cur: Currency) => {
    setSavedMsg(null);
    await actions.setCurrency(cur, false);
    setSavedMsg(`Default workspace currency updated to ${cur}. All quotes & landed totals converted.`);
  };

  const handleRefresh = async () => {
    setSavedMsg(null);
    await actions.refreshFxRates();
    setSavedMsg("Live FX table refreshed from backend rates.");
  };

  const activeCurrency = currencySettings.default_currency;
  const sampleQuoteUsd = 935; // QT-1001-A (650 + 190 + 95)
  const convertedSample = convertCurrency(
    sampleQuoteUsd,
    "USD",
    activeCurrency,
    currencySettings.fx_rates_to_inr,
  );

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Settings — Live FX Default Currency
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
            Choose your exporter comparison currency. All partner quotes, landed
            freight estimates, and invoice totals convert deterministically via{" "}
            <code className="font-mono text-xs text-ink">
              /api/settings/currency
            </code>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={isLoadingSettings}
          className="pressable inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-medium text-ink hover:border-holding disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoadingSettings ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh Live FX Rates</span>
        </button>
      </section>

      {savedMsg ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-sighted-border bg-sighted-surface px-4 py-3 text-xs font-medium text-sighted"
        >
          {savedMsg}
        </div>
      ) : null}

      <section aria-label="Currency selection" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SUPPORTED_CURRENCIES.map((cur) => {
          const active = cur === activeCurrency;
          const rateToInr = currencySettings.fx_rates_to_inr[cur] ?? 1;
          return (
            <button
              key={cur}
              type="button"
              onClick={() => void handleSelect(cur)}
              disabled={isLoadingSettings}
              aria-pressed={active}
              className={`pressable flex items-start justify-between rounded-2xl border p-5 text-left ${
                active
                  ? "border-holding-border bg-holding-surface/60"
                  : "border-border bg-surface hover:border-border-strong"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xl font-semibold text-ink">
                    {cur}
                  </span>
                  {active ? <StatusPill tone="holding">Active Default</StatusPill> : null}
                </div>
                <div className="mt-1 text-sm font-medium text-ink-secondary">
                  {CURRENCY_LABELS[cur].name}
                </div>
                <div className="mt-0.5 text-xs text-ink-muted">
                  {CURRENCY_LABELS[cur].country}
                </div>
                <div className="mt-3 font-mono text-xs tabular-nums text-ink-secondary">
                  1 {cur} = ₹{rateToInr.toFixed(2)} INR
                </div>
              </div>
              {active ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-holding text-paper">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              ) : null}
            </button>
          );
        })}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-serif text-xl font-medium text-ink">
            Live Conversion Preview (SHP-1001 Quote QT-1001-A)
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Mumbai Freight Solutions original quote: USD 935.00 (Freight + Origin THC + Customs)
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-4 rounded-xl border border-border bg-paper p-4">
            <div>
              <div className="text-xs text-ink-muted">Converted Landed Quote</div>
              <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-holding">
                {formatMoney(convertedSample, activeCurrency)}
              </div>
            </div>
            <div className="font-mono text-xs text-ink-muted">
              FX Source: {currencySettings.fx_source}
              <br />
              Updated: {formatIstDateTime(currencySettings.updated_at)} IST
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-serif text-xl font-medium text-ink">
            FX Rate Ledger (Base: INR)
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-border text-ink-muted">
                  <th className="py-2">Currency</th>
                  <th className="py-2">1 Unit → INR</th>
                  <th className="py-2">₹10,000 INR → Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {SUPPORTED_CURRENCIES.map((cur) => {
                  const r = currencySettings.fx_rates_to_inr[cur] ?? 1;
                  return (
                    <tr key={cur}>
                      <td className="py-2 font-semibold text-ink">{cur}</td>
                      <td className="py-2 text-ink-secondary">₹{r.toFixed(2)}</td>
                      <td className="py-2 text-ink-secondary">
                        {formatMoney(10000 / r, cur)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
