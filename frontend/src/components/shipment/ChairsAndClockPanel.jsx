import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Lock,
  Send,
  ShieldAlert,
  Ship,
  Truck,
  Warehouse,
} from "lucide-react";
import { api, ApiError, isQuoteDriftDetail } from "../../lib/api";
import { convertCurrency, formatIstDateTime, formatMoney } from "../../lib/fx";
import { StatusPill } from "../StatusPill";

const INCOTERM_EXPORTER_CHAIRS = {
  EXW: [],
  FCA: ["transporter", "customs_broker"],
  FAS: ["transporter", "customs_broker", "warehouse"],
  FOB: ["transporter", "customs_broker", "warehouse"],
  CFR: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  CIF: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  DDP: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
};

const CHAIR_FLOW_ORDER = [
  "transporter",
  "warehouse",
  "customs_broker",
  "freight_forwarder",
];

const ROLE_LABELS = {
  transporter: "Transporter",
  warehouse: "Warehouse / CFS",
  customs_broker: "Customs Broker (CHA)",
  freight_forwarder: "Freight Forwarder",
};

const ROLE_ICONS = {
  transporter: Truck,
  warehouse: Warehouse,
  customs_broker: FileCheck2,
  freight_forwarder: Ship,
};

const GRAPH_COORDS = {
  exporter: { x: 84, y: 155, xPct: "11%", yPct: "50%" },
  transporter: { x: 262, y: 76, xPct: "34.5%", yPct: "24.5%" },
  warehouse: { x: 262, y: 234, xPct: "34.5%", yPct: "75.5%" },
  customs_broker: { x: 478, y: 76, xPct: "63%", yPct: "24.5%" },
  freight_forwarder: { x: 478, y: 234, xPct: "63%", yPct: "75.5%" },
  buyer: { x: 676, y: 155, xPct: "89%", yPct: "50%" },
};

function curveBetween(a, b, bend = 0) {
  const mx = (a.x + b.x) / 2 + bend;
  const my = (a.y + b.y) / 2;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
}

export function ChairsAndClockPanel({ passport, clockSteps }) {
  const [previewIncoterm, setPreviewIncoterm] = useState(passport.incoterm || "FOB");
  const [batonHolder, setBatonHolder] = useState("customs_broker");
  const [batonOfferedTo, setBatonOfferedTo] = useState(null);
  const [selectedRole, setSelectedRole] = useState("customs_broker");
  const ownedRoles = INCOTERM_EXPORTER_CHAIRS[previewIncoterm] ?? [];

  const chairsByRole = Object.fromEntries(
    (passport.baton_chairs || []).map((c) => [c.role, c]),
  );
  const orderedChairs = CHAIR_FLOW_ORDER.map(
    (role) =>
      chairsByRole[role] ?? {
        role,
        required: ownedRoles.includes(role),
        assigned_org_id: null,
        status: "empty",
      },
  );
  const holderIdx = CHAIR_FLOW_ORDER.indexOf(batonHolder);
  const selectedChair =
    orderedChairs.find((c) => c.role === selectedRole) ?? orderedChairs[0];

  const relayEdges = [
    ["transporter", "warehouse", -34],
    ["warehouse", "customs_broker", 0],
    ["customs_broker", "freight_forwarder", 34],
    ["freight_forwarder", "buyer", 0],
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Node-and-Edge Graph: Partner Chairs + Incoterm Translator + Two-Key Baton */}
      <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink">
              Partner Chairs &amp; Two-Key Baton Graph
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Click any node to inspect custody or trigger{" "}
              <span className="font-mono text-ink">Key 1 → Key 2</span> baton handoff under{" "}
              <span className="font-mono font-semibold text-ink">{previewIncoterm}</span>.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-paper p-1">
            {["EXW", "FOB", "CIF", "DDP"].map((term) => (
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

        {/* Graph Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sighted font-medium">
              <span className="h-0.5 w-4 bg-emerald-600" />
              Exporter Controls ({ownedRoles.length}/4)
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink-muted font-medium">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
              Buyer Seat ({4 - ownedRoles.length}/4)
            </span>
            <span className="inline-flex items-center gap-1.5 text-holding font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-holding" />
              Holds Baton
            </span>
          </div>
          <span className="font-mono text-ink-muted">
            {passport.origin_locode} → {passport.destination_locode}
          </span>
        </div>

        {/* Interactive Node & Edge Graph Canvas */}
        <div className="mt-3 overflow-x-auto">
          <div
            className="relative h-[310px] min-w-[660px] rounded-xl border border-border bg-paper"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(148,163,184,0.28) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
            {/* SVG Edges Layer */}
            <svg
              viewBox="0 0 760 310"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="arrow-muted"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
                </marker>
                <marker
                  id="arrow-sighted"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
                </marker>
                <marker
                  id="arrow-holding"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
                </marker>
              </defs>

              {/* Incoterm Control Edges: Exporter -> 4 Partner Chairs */}
              {CHAIR_FLOW_ORDER.map((role) => {
                const exporterOwns = ownedRoles.includes(role);
                const target = GRAPH_COORDS[role];
                const bendY = target.y < 155 ? -20 : 20;
                const pathD = `M ${GRAPH_COORDS.exporter.x} ${GRAPH_COORDS.exporter.y} Q 160 ${155 + bendY} ${target.x} ${target.y}`;
                return (
                  <path
                    key={`own-${role}`}
                    d={pathD}
                    fill="none"
                    stroke={exporterOwns ? "#10b981" : "#cbd5e1"}
                    strokeWidth={exporterOwns ? 1.8 : 1.2}
                    strokeDasharray={exporterOwns ? undefined : "4 4"}
                    opacity={exporterOwns ? 0.65 : 0.7}
                  />
                );
              })}

              {/* Supply-Chain Relay Edges */}
              {relayEdges.map(([fromKey, toKey, bend], idx) => {
                const passed = idx < holderIdx;
                const d = curveBetween(GRAPH_COORDS[fromKey], GRAPH_COORDS[toKey], bend);
                return (
                  <path
                    key={`relay-${fromKey}-${toKey}`}
                    d={d}
                    fill="none"
                    stroke={passed ? "#059669" : "#94a3b8"}
                    strokeWidth={passed ? 2.4 : 1.75}
                    markerEnd={passed ? "url(#arrow-sighted)" : "url(#arrow-muted)"}
                  />
                );
              })}

              {/* Active Two-Key Baton Pending Offer Edge */}
              {batonOfferedTo && GRAPH_COORDS[batonOfferedTo] ? (
                <motion.path
                  d={curveBetween(
                    GRAPH_COORDS[batonHolder],
                    GRAPH_COORDS[batonOfferedTo],
                    batonHolder === batonOfferedTo ? 0 : 18,
                  )}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2.8}
                  strokeDasharray="6 4"
                  markerEnd="url(#arrow-holding)"
                  initial={{ pathLength: 0.2, opacity: 0.5 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.45 }}
                />
              ) : null}
            </svg>

            {/* Exporter Hub Node */}
            <div
              style={{ left: GRAPH_COORDS.exporter.xPct, top: GRAPH_COORDS.exporter.yPct }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex w-[112px] flex-col items-center rounded-2xl border-2 border-ink/20 bg-surface px-2.5 py-2 text-center shadow-sm"
            >
              <span className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                Origin Hub
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-ink leading-tight">
                {passport.exporter_name.split(",")[0]}
              </span>
              <span className="mt-1 rounded bg-holding-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-holding">
                {previewIncoterm}
              </span>
            </div>

            {/* 4 Interactive Partner Chair Nodes */}
            {orderedChairs.map((chair, idx) => {
              const coord = GRAPH_COORDS[chair.role];
              const exporterOwns = ownedRoles.includes(chair.role);
              const hasBaton = batonHolder === chair.role;
              const isOffered = batonOfferedTo === chair.role;
              const isSelected = selectedRole === chair.role;
              const Icon = ROLE_ICONS[chair.role] ?? Ship;

              return (
                <button
                  key={chair.role}
                  type="button"
                  onClick={() => setSelectedRole(chair.role)}
                  style={{ left: coord.xPct, top: coord.yPct }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex w-[148px] flex-col items-center rounded-2xl border px-3 py-2 text-center transition-all ${
                    hasBaton
                      ? "border-2 border-holding bg-holding-surface shadow-md ring-4 ring-holding/15"
                      : isOffered
                        ? "border-2 border-dashed border-sighted bg-sighted-surface/70 shadow-sm"
                        : isSelected
                          ? "border-2 border-ink bg-surface shadow-sm"
                          : exporterOwns
                            ? "border-sighted-border bg-surface hover:border-ink/50"
                            : "border-border-strong bg-surface-elevated/80 hover:border-ink/40"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-mono text-[9px] font-semibold text-ink-muted">
                      #{idx + 1}
                    </span>
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                        hasBaton
                          ? "bg-holding text-paper"
                          : exporterOwns
                            ? "bg-sighted-surface text-sighted"
                            : "bg-paper text-ink-muted"
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        hasBaton
                          ? "bg-holding animate-ping"
                          : exporterOwns
                            ? "bg-emerald-500"
                            : "bg-slate-300"
                      }`}
                    />
                  </div>

                  <div className="mt-1 text-[11px] font-semibold text-ink leading-tight">
                    {ROLE_LABELS[chair.role] ?? chair.role}
                  </div>
                  <div className="mt-0.5 max-w-full truncate font-mono text-[9px] text-ink-muted">
                    {chair.assigned_org_id ?? "Unassigned"}
                  </div>

                  {hasBaton ? (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-holding px-2 py-0.5 text-[9px] font-semibold text-paper">
                      <ArrowRightLeft className="h-2.5 w-2.5" aria-hidden="true" />
                      Holds Baton
                    </span>
                  ) : isOffered ? (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sighted px-2 py-0.5 text-[9px] font-semibold text-paper">
                      <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />
                      Key 2 Pending
                    </span>
                  ) : (
                    <span className="mt-1.5 font-mono text-[9px] text-ink-muted">
                      {exporterOwns ? "Exporter Seat" : "Buyer Seat"}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Destination / Buyer Guest Node */}
            <div
              style={{ left: GRAPH_COORDS.buyer.xPct, top: GRAPH_COORDS.buyer.yPct }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex w-[108px] flex-col items-center rounded-2xl border border-border-strong bg-surface px-2.5 py-2 text-center shadow-sm"
            >
              <span className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                Destination
              </span>
              <span className="mt-0.5 font-mono text-xs font-semibold text-ink">
                {passport.destination_locode}
              </span>
              <span className="mt-1 text-[10px] text-ink-muted">Buyer Seat</span>
            </div>
          </div>
        </div>

        {/* Selected Node Inspector & Two-Key Baton Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-paper px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">
                {ROLE_LABELS[selectedChair.role] ?? selectedChair.role}
              </span>
              <StatusPill
                tone={ownedRoles.includes(selectedChair.role) ? "sighted" : "neutral"}
              >
                {ownedRoles.includes(selectedChair.role) ? "Exporter Owns" : "Buyer Seat"}
              </StatusPill>
              <span className="font-mono text-[11px] text-ink-muted">
                {selectedChair.assigned_org_id ?? "Unassigned Chair"}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Current Custody:{" "}
              <span className="font-medium text-holding">
                {ROLE_LABELS[batonHolder] ?? batonHolder}
              </span>
              {batonOfferedTo
                ? ` → Offering to ${ROLE_LABELS[batonOfferedTo] ?? batonOfferedTo}`
                : ""}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {batonHolder === selectedChair.role ? (
              <span className="inline-flex items-center gap-1 rounded-lg border border-holding-border bg-holding-surface px-2.5 py-1 text-[11px] font-semibold text-holding">
                <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                Active Holder
              </span>
            ) : batonOfferedTo === selectedChair.role ? (
              <button
                type="button"
                onClick={() => {
                  setBatonHolder(selectedChair.role);
                  setBatonOfferedTo(null);
                }}
                className="pressable inline-flex items-center gap-1 rounded-lg border border-sighted-border bg-sighted-surface px-3 py-1 text-[11px] font-semibold text-sighted"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Key 2: Accept Baton
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setBatonOfferedTo(selectedChair.role)}
                className="pressable inline-flex items-center gap-1 rounded-lg border border-border-strong bg-surface px-3 py-1 text-[11px] font-medium text-ink-secondary hover:border-holding hover:text-holding"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Key 1: Offer Baton Here
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Reverse Cut-Off Clock (IST) */}
      <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-holding" aria-hidden="true"/>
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
            return (<li key={step.step_name} className={`rounded-xl border px-3.5 py-2.5 text-xs ${isActive
                    ? "border-holding-border bg-holding-surface/40"
                    : isCompleted
                        ? "border-sighted-border/60 bg-paper"
                        : "border-border bg-paper/70"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{step.step_name}</span>
                  <span className="font-mono tabular-nums text-ink-secondary">
                    {formatIstDateTime(step.deadline_ist)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span>Buffer: +{step.buffer_hours}h</span>
                  <span className={isActive
                    ? "text-holding font-medium"
                    : isCompleted
                        ? "text-sighted"
                        : "text-ink-muted"}>
                    {step.status}
                  </span>
                </div>
                {step.holiday_note ? (<div className="mt-1 text-[11px] text-holding">
                    {step.holiday_note}
                  </div>) : null}
              </li>);
        })}
        </ol>
      </section>
    </div>);
}
export function RfqAndQuotesPanel({ shipmentId, quotes, currencySettings, onActionComplete, }) {
    const [dispatching, setDispatching] = useState(false);
    const [receipts, setReceipts] = useState([]);
    const [lockedQuotes, setLockedQuotes] = useState({});
    const [driftAlert, setDriftAlert] = useState(null);
    const [busyQuoteId, setBusyQuoteId] = useState(null);
    const displayCurrency = currencySettings.default_currency;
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
        }
        finally {
            setDispatching(false);
        }
    };
    const handleLockQuote = async (quote) => {
        setBusyQuoteId(quote.quote_id);
        setDriftAlert(null);
        try {
            const locked = await api.lockQuote(quote.quote_id, {
                inclusions: ["Ocean Freight", "Origin THC", "BL Fee", "Customs Filing"],
            });
            setLockedQuotes((prev) => ({ ...prev, [quote.quote_id]: locked }));
            await onActionComplete();
        }
        finally {
            setBusyQuoteId(null);
        }
    };
    const handleTestRateDrift = async (quote) => {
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
        }
        catch (err) {
            if (err instanceof ApiError && err.status === 409 && isQuoteDriftDetail(err.detail)) {
                setDriftAlert(err.detail.detail);
                await onActionComplete();
            }
        }
        finally {
            setBusyQuoteId(null);
        }
    };
    return (<section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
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

        <button type="button" onClick={() => void handleOneClickRfq()} disabled={dispatching} className="pressable inline-flex items-center gap-2 rounded-xl bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50">
          <Send className="h-3.5 w-3.5" aria-hidden="true"/>
          <span>
            {dispatching
            ? "Dispatching RFQs…"
            : "1-Click Request Quotes (Gmail + WhatsApp + Logi-Sys)"}
          </span>
        </button>
      </div>

      {/* Outbound dispatch receipts */}
      {receipts.length > 0 ? (<div className="rounded-xl border border-sighted-border bg-sighted-surface/50 p-3.5">
          <div className="text-xs font-semibold text-sighted">
            Dispatched {receipts.length} RFQs across Gmail, WhatsApp &amp; Logi-Sys
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {receipts.map((r) => (<div key={r.dispatch_id} className="rounded-lg border border-border bg-paper px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-ink">{r.lsp_id}</span>
                  <StatusPill tone="locked">{r.channel}</StatusPill>
                </div>
                <div className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                  {r.recipient}
                </div>
                <div className="mt-0.5 text-[11px] text-sighted">{r.status}</div>
              </div>))}
          </div>
        </div>) : null}

      {/* Rate-Drift 409 Alarm */}
      {driftAlert ? (<div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-conflict-border bg-conflict-surface p-4 text-xs">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-conflict" aria-hidden="true"/>
            <div>
              <div className="font-semibold text-conflict">
                409 Conflict — Rate-Drift Alarm Triggered ({driftAlert.drift_pct > 0 ? "+" : ""}
                {driftAlert.drift_pct}%)
              </div>
              <p className="mt-0.5 text-ink-secondary">{driftAlert.message}</p>
            </div>
          </div>
          <StatusPill tone="conflict" icon={<AlertTriangle className="h-3 w-3"/>}>
            Blocked &amp; Ticketed
          </StatusPill>
        </div>) : null}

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
            const converted = convertCurrency(q.total_original, q.original_currency, displayCurrency, currencySettings.fx_rates_to_inr);
            const isLocked = Boolean(lockedQuotes[q.quote_id]);
            return (<tr key={q.quote_id} className="align-top">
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
                      <button type="button" onClick={() => void handleLockQuote(q)} disabled={busyQuoteId === q.quote_id} className={`pressable inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${isLocked
                    ? "border-locked-border bg-locked-surface text-locked"
                    : "border-border-strong bg-surface-elevated text-ink hover:border-locked"}`}>
                        <Lock className="h-3 w-3" aria-hidden="true"/>
                        <span>{isLocked ? "Locked" : "Lock Quote"}</span>
                      </button>
                      <button type="button" onClick={() => void handleTestRateDrift(q)} disabled={busyQuoteId === q.quote_id} className="pressable rounded-lg border border-conflict-border/70 bg-conflict-surface/40 px-2.5 py-1 text-[11px] text-conflict hover:bg-conflict-surface">
                        Test +12% Drift
                      </button>
                    </div>
                  </td>
                </tr>);
        })}
          </tbody>
        </table>
      </div>
    </section>);
}
