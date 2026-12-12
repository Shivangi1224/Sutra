import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Lock,
  Send,
  ShieldAlert,
} from "lucide-react";
import type {
  Currency,
  Incoterm,
  LensRole,
  NormalizedQuote,
  OutboundDispatchReceipt,
  QuoteDriftAlert,
  QuoteLockRecord,
  ReverseClockStep,
  UserCurrencySettings,
} from "@contracts/frontend_types";
import { api, ApiError, isQuoteDriftDetail, type PassportLensResponse } from "../../lib/api";
import { convertCurrency, formatIstDateTime, formatMoney } from "../../lib/fx";
import { StatusPill } from "../StatusPill";

const INCOTERM_EXPORTER_CHAIRS: Record<string, LensRole[]> = {
  EXW: [],
  FCA: ["transporter", "customs_broker"],
  FAS: ["transporter", "customs_broker", "warehouse"],
  FOB: ["transporter", "customs_broker", "warehouse"],
  CFR: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  CIF: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  DDP: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
};

const ROLE_LABELS: Record<string, string> = {
  transporter: "Transporter",
  warehouse: "Warehouse / CFS",
  customs_broker: "Customs Broker (CHA)",
  freight_forwarder: "Freight Forwarder",
};

interface ChairsAndClockPanelProps {
  passport: PassportLensResponse;
  clockSteps: ReverseClockStep[];
}

export function ChairsAndClockPanel({
  passport,
  clockSteps,
}: ChairsAndClockPanelProps) {
  const [previewIncoterm, setPreviewIncoterm] = useState<Incoterm>(
    (passport.incoterm as Incoterm) || "FOB",
  );
  const [batonHolder, setBatonHolder] = useState<LensRole>("customs_broker");
  const [batonOfferedTo, setBatonOfferedTo] = useState<LensRole | null>(null);

  const ownedRoles = INCOTERM_EXPORTER_CHAIRS[previewIncoterm] ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Empty Chairs + Incoterm Translator + Two-Key Baton */}
      <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink">
              Partner Chairs &amp; Two-Key Baton
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Incoterm <span className="font-mono text-ink">{previewIncoterm}</span>{" "}
              determines which chairs the exporter must fill vs buyer-nominated seats.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-paper p-1">
            {(["EXW", "FOB", "CIF", "DDP"] as Incoterm[]).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setPreviewIncoterm(term)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                  previewIncoterm === term
                    ? "bg-holding text-paper"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {passport.baton_chairs.map((chair) => {
            const exporterOwns = ownedRoles.includes(chair.role);
            const hasBaton = batonHolder === chair.role;
            const isOffered = batonOfferedTo === chair.role;

            return (
              <div
                key={chair.role}
                className={`relative rounded-xl border p-4 transition-colors ${
                  hasBaton
                    ? "border-holding-border bg-holding-surface/40"
                    : chair.status === "accepted"
                      ? "border-sighted-border/70 bg-paper"
                      : "border-border bg-paper"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-ink">
                      {ROLE_LABELS[chair.role] ?? chair.role}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {chair.assigned_org_id ?? "Unassigned Chair"}
                    </div>
                  </div>
                  <StatusPill
                    tone={
                      exporterOwns
                        ? chair.assigned_org_id
                          ? "sighted"
                          : "holding"
                        : "neutral"
                    }
                  >
                    {exporterOwns ? "Exporter Owns" : "Buyer Seat"}
                  </StatusPill>
                </div>

                {/* Two-Key Baton indicator */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3">
                  {hasBaton ? (
                    <motion.div
                      layoutId="active-baton-pill"
                      transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-holding-border bg-holding-surface px-2.5 py-0.5 text-[11px] font-semibold text-holding"
                    >
                      <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                      <span>Holds Baton</span>
                    </motion.div>
                  ) : isOffered ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBatonHolder(chair.role);
                        setBatonOfferedTo(null);
                      }}
                      className="pressable inline-flex items-center gap-1 rounded-full border border-sighted-border bg-sighted-surface px-2.5 py-0.5 text-[11px] font-semibold text-sighted"
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Key 2: Accept Baton</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setBatonOfferedTo(chair.role)}
                      className="pressable rounded-full border border-border-strong bg-surface-elevated px-2.5 py-0.5 text-[11px] text-ink-secondary hover:border-holding hover:text-holding"
                    >
                      Key 1: Offer Baton
                    </button>
                  )}

                  <span className="font-mono text-[11px] text-ink-muted">
                    {chair.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reverse Cut-Off Clock (IST) */}
      <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-holding" aria-hidden="true" />
            <h2 className="font-serif text-xl font-medium text-ink">
              Reverse Cut-Off Clock
            </h2>
          </div>
          <span className="font-mono text-xs text-ink-muted">IST (UTC+5:30)</span>
        </div>

        <ol className="mt-4 space-y-2.5">
          {clockSteps.map((step) => {
            const isCompleted = step.status === "completed";
            const isActive = step.status === "active";
            return (
              <li
                key={step.step_name}
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  isActive
                    ? "border-holding-border bg-holding-surface/40"
                    : isCompleted
                      ? "border-sighted-border/60 bg-paper"
                      : "border-border bg-paper/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{step.step_name}</span>
                  <span className="font-mono tabular-nums text-ink-secondary">
                    {formatIstDateTime(step.deadline_ist)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span>Buffer: +{step.buffer_hours}h</span>
                  <span
                    className={
                      isActive
                        ? "text-holding font-medium"
                        : isCompleted
                          ? "text-sighted"
                          : "text-ink-muted"
                    }
                  >
                    {step.status}
                  </span>
                </div>
                {step.holiday_note ? (
                  <div className="mt-1 text-[11px] text-holding">
                    {step.holiday_note}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

interface RfqAndQuotesPanelProps {
  shipmentId: string;
  quotes: NormalizedQuote[];
  currencySettings: UserCurrencySettings;
  onActionComplete: () => Promise<void>;
}

export function RfqAndQuotesPanel({
  shipmentId,
  quotes,
  currencySettings,
  onActionComplete,
}: RfqAndQuotesPanelProps) {
  const [dispatching, setDispatching] = useState(false);
  const [receipts, setReceipts] = useState<OutboundDispatchReceipt[]>([]);
  const [lockedQuotes, setLockedQuotes] = useState<Record<string, QuoteLockRecord>>({});
  const [driftAlert, setDriftAlert] = useState<QuoteDriftAlert | null>(null);
  const [busyQuoteId, setBusyQuoteId] = useState<string | null>(null);

  const displayCurrency: Currency = currencySettings.default_currency;

  const handleOneClickRfq = async () => {
    setDispatching(true);
    try {
      const res = await api.dispatchOneClickRfq({
        shipment_id: shipmentId,
        service_categories: ["freight_forwarder", "customs_broker", "transporter"],
        max_providers_per_category: 2,
        dispatch_via_channels: ["email", "whatsapp", "logisys_webhook"],
      });
      setReceipts(res);
      await onActionComplete();
    } finally {
      setDispatching(false);
    }
  };

  const handleLockQuote = async (quote: NormalizedQuote) => {
    setBusyQuoteId(quote.quote_id);
    setDriftAlert(null);
    try {
      const locked = await api.lockQuote(quote.quote_id, {
        inclusions: ["Ocean Freight", "Origin THC", "BL Fee", "Customs Filing"],
      });
      setLockedQuotes((prev) => ({ ...prev, [quote.quote_id]: locked }));
      await onActionComplete();
    } finally {
      setBusyQuoteId(null);
    }
  };

  const handleTestRateDrift = async (quote: NormalizedQuote) => {
    setBusyQuoteId(quote.quote_id);
    setDriftAlert(null);
    try {
      // Ensure locked first
      if (!lockedQuotes[quote.quote_id]) {
        const locked = await api.lockQuote(quote.quote_id);
        setLockedQuotes((prev) => ({ ...prev, [quote.quote_id]: locked }));
      }
      // Attempt silent +12% surcharge revision -> backend raises 409 QuoteDriftAlert
      const attempted = Math.round(quote.total_inr * 1.12);
      await api.lockQuote(quote.quote_id, { attempted_total_inr: attempted });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && isQuoteDriftDetail(err.detail)) {
        setDriftAlert(err.detail.detail);
        await onActionComplete();
      }
    } finally {
      setBusyQuoteId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="font-serif text-xl font-medium text-ink">
            1-Click Multi-Channel RFQ &amp; Quote Lock
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Auto-fills lane, container, and HS code from {shipmentId}; all quotes
            normalize dynamically to{" "}
            <span className="font-mono text-holding">{displayCurrency}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleOneClickRfq()}
          disabled={dispatching}
          className="pressable inline-flex items-center gap-2 rounded-xl bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {dispatching
              ? "Dispatching RFQs…"
              : "1-Click Request Quotes (Gmail + WhatsApp + Logi-Sys)"}
          </span>
        </button>
      </div>

      {/* Outbound dispatch receipts */}
      {receipts.length > 0 ? (
        <div className="rounded-xl border border-sighted-border bg-sighted-surface/50 p-3.5">
          <div className="text-xs font-semibold text-sighted">
            Dispatched {receipts.length} RFQs across Gmail, WhatsApp &amp; Logi-Sys
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {receipts.map((r) => (
              <div
                key={r.dispatch_id}
                className="rounded-lg border border-border bg-paper px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-ink">{r.lsp_id}</span>
                  <StatusPill tone="locked">{r.channel}</StatusPill>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                  {r.recipient}
                </div>
                <div className="mt-0.5 text-[11px] text-sighted">{r.status}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Rate-Drift 409 Alarm */}
      {driftAlert ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-conflict-border bg-conflict-surface p-4 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-conflict" aria-hidden="true" />
            <div>
              <div className="font-semibold text-conflict">
                409 Conflict — Rate-Drift Alarm Triggered ({driftAlert.drift_pct > 0 ? "+" : ""}
                {driftAlert.drift_pct}%)
              </div>
              <p className="mt-0.5 text-ink-secondary">{driftAlert.message}</p>
            </div>
          </div>
          <StatusPill tone="conflict" icon={<AlertTriangle className="h-3 w-3" />}>
            Blocked &amp; Ticketed
          </StatusPill>
        </div>
      ) : null}

      {/* Normalized Quotes Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-ink-muted">
              <th className="py-2.5 pr-3 font-medium">Partner &amp; Channel</th>
              <th className="px-3 py-2.5 font-medium">Transit</th>
              <th className="px-3 py-2.5 font-medium">Original Quote</th>
              <th className="px-3 py-2.5 font-medium">
                Normalized ({displayCurrency})
              </th>
              <th className="px-3 py-2.5 font-medium">Notes</th>
              <th className="pl-3 py-2.5 text-right font-medium">Quote Lock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {quotes.map((q) => {
              const converted = convertCurrency(
                q.total_original,
                q.original_currency,
                displayCurrency,
                currencySettings.fx_rates_to_inr,
              );
              const isLocked = Boolean(lockedQuotes[q.quote_id]);
              return (
                <tr key={q.quote_id} className="align-top">
                  <td className="py-3 pr-3">
                    <div className="font-medium text-ink">{q.lsp_name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {q.quote_id} · {q.source_channel}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-ink-secondary">
                    {q.transit_days}d
                  </td>
                  <td className="px-3 py-3 font-mono text-ink-secondary">
                    {formatMoney(q.total_original, q.original_currency)}
                  </td>
                  <td className="px-3 py-3 font-mono font-semibold text-holding">
                    {formatMoney(converted, displayCurrency)}
                  </td>
                  <td className="max-w-xs px-3 py-3 text-ink-muted">
                    {q.notes ?? "—"}
                  </td>
                  <td className="pl-3 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleLockQuote(q)}
                        disabled={busyQuoteId === q.quote_id}
                        className={`pressable inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                          isLocked
                            ? "border-locked-border bg-locked-surface text-locked"
                            : "border-border-strong bg-surface-elevated text-ink hover:border-locked"
                        }`}
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>{isLocked ? "Locked" : "Lock Quote"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTestRateDrift(q)}
                        disabled={busyQuoteId === q.quote_id}
                        className="pressable rounded-lg border border-conflict-border/70 bg-conflict-surface/40 px-2.5 py-1 text-[11px] text-conflict hover:bg-conflict-surface"
                      >
                        Test +12% Drift
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
