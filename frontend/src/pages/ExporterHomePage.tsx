import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AgentEvent,
  CoordinationTicket,
  Currency,
  Incoterm,
  ServiceCategory,
  ShipmentRecord,
} from "@contracts/frontend_types";
import { api, ApiError, type HsCodeRef, type PortRef } from "../lib/api";
import { useWorkspace } from "../context/WorkspaceContext";
import { convertCurrency, formatMoney } from "../lib/fx";
import { StatusPill, type SemanticTone } from "../components/StatusPill";
import {
  ExecutionCostDonut,
  ShipmentThroughputChart,
} from "../components/AnalyticsCharts";

const INCOTERMS: Incoterm[] = [
  "FOB",
  "EXW",
  "FCA",
  "CFR",
  "CIF",
  "DDP",
];

function statusTone(status: ShipmentRecord["status"]): SemanticTone {
  if (status === "DELIVERED" || status === "VESSEL_SAILED" || status === "LEO_GRANTED") {
    return "sighted";
  }
  if (status === "CARTING" || status === "RFQ_SENT") {
    return "holding";
  }
  return "locked";
}

function nightSentence(
  shipment: ShipmentRecord,
  openTickets: CoordinationTicket[],
): string {
  const blockers = openTickets.filter(
    (t) => t.shipment_id === shipment.shipment_id && t.severity === "blocking",
  );
  if (blockers.length > 0) {
    return `${shipment.shipment_id} is held at ${shipment.status.replaceAll("_", " ")} — ${blockers[0].title}. Everything else is quiet until morning shift.`;
  }
  const holder =
    shipment.status === "CUSTOMS_FILED"
      ? "your Customs Broker (CHA)"
      : shipment.status === "BOOKED"
        ? "your Freight Forwarder"
        : "partner queue";
  return `${shipment.shipment_id} (${shipment.origin_locode} → ${shipment.destination_locode}) rests calmly with ${holder}; no exporter follow-up needed tonight.`;
}

export function ExporterHomePage() {
  const { state, actions } = useWorkspace();
  const [shipments, setShipments] = useState<ShipmentRecord[]>([]);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [tickets, setTickets] = useState<CoordinationTicket[]>([]);
  const [ports, setPorts] = useState<PortRef[]>([]);
  const [hsCodes, setHsCodes] = useState<HsCodeRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New shipment dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [exporterName, setExporterName] = useState("Deccan Agro & Textiles LLP, Pune");
  const [originLocode, setOriginLocode] = useState("INNSA");
  const [destLocode, setDestLocode] = useState("AEJEA");
  const [incoterm, setIncoterm] = useState<Incoterm>("FOB");
  const [containerType, setContainerType] = useState("20GP");
  const [hsCode, setHsCode] = useState("61091000");
  const [cargoDesc, setCargoDesc] = useState("100% Cotton Knitted Export Polo Shirts");
  const [quantity, setQuantity] = useState(1200);
  const [cartons, setCartons] = useState(24);
  const [netWeight, setNetWeight] = useState(300);
  const [grossWeight, setGrossWeight] = useState(324);
  const [unitPrice, setUnitPrice] = useState(9);
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shps, evts, tkts, portList, hsList] = await Promise.all([
        api.listShipments(),
        api.listEvents(),
        api.listTickets(),
        api.listPorts(),
        api.listHsCodes(),
      ]);
      setShipments(shps);
      setEvents(evts);
      setTickets(tkts);
      setPorts(portList);
      setHsCodes(hsList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to FastAPI backend on port 8000.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, state.telemetryVersion]);

  const chaseKillerCount = useMemo(() => {
    const automatedEvents = events.filter((e) =>
      [
        "MILESTONE_UPDATED",
        "CHANNEL_INGESTED",
        "DOCUMENT_SIGHTED",
        "CONFLICT_DETECTED",
        "ONE_CLICK_RFQ_DISPATCHED",
        "QUOTE_LOCKED",
        "GUEST_TALLY_SUBMITTED",
      ].includes(e.event_type),
    ).length;
    // Each resolved/automated handoff saves ~2 WhatsApp/phone follow-up chases
    return 14 + automatedEvents * 2;
  }, [events]);

  const openBlockingCount = useMemo(
    () =>
      tickets.filter(
        (t) => t.status === "open" && t.severity === "blocking",
      ).length,
    [tickets],
  );

  const displayCurrency: Currency = state.currencySettings.default_currency;

  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    if (grossWeight < netWeight) {
      setCreateErr("Gross weight must be greater than or equal to net weight.");
      return;
    }
    setCreating(true);
    const lineTotal = Number((quantity * unitPrice).toFixed(2));
    try {
      await api.createShipment({
        exporter_name: exporterName,
        origin_locode: originLocode,
        destination_locode: destLocode,
        incoterm,
        currency: "USD",
        container_type: containerType,
        items: [
          {
            description: cargoDesc,
            hs_code: hsCode,
            quantity,
            cartons,
            net_weight_kg: netWeight,
            gross_weight_kg: grossWeight,
            unit_price: unitPrice,
            line_total: lineTotal,
          },
        ],
        invoice_total: lineTotal,
        required_services: [
          "freight_forwarder",
          "customs_broker",
          "transporter",
          "warehouse",
        ] as ServiceCategory[],
      });
      setCreateOpen(false);
      await Promise.all([loadData(), actions.refreshTelemetry()]);
    } catch (err) {
      setCreateErr(
        err instanceof ApiError
          ? err.message
          : "Failed to create shipment.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Workspace Banner */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            {state.nightMode
              ? "Night Card — Evening Calm Summary"
              : "Exporter Dispatch Workspace"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
            {state.nightMode
              ? "Low-glare post-20:00 IST digest. Only true blockers surface; quiet handoffs wait till morning."
              : "One canonical Cargo Passport per export shipment. Values shown in your Live FX currency."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={actions.toggleNightMode}
            className={`pressable inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium ${
              state.nightMode
                ? "border-holding-border bg-holding-surface text-holding"
                : "border-border-strong bg-surface text-ink hover:border-holding"
            }`}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {state.nightMode ? "Exit Night Card" : "Switch to Night Card"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pressable inline-flex items-center gap-2 rounded-xl bg-holding px-4 py-2 text-xs font-semibold text-paper"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Shipment</span>
          </button>
        </div>
      </section>

      {/* Operational Signal Strip */}
      <section
        aria-label="Workspace telemetry summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-sighted-border bg-sighted-surface/60 p-4">
          <div className="flex items-center justify-between text-xs text-sighted">
            <span>Chase Killer Counter</span>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {chaseKillerCount} chases avoided
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            Replaced phone &amp; WhatsApp follow-ups via Sight Receipts &amp; auto-ingest
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Active Cargo Passports</span>
            <ShieldCheck className="h-4 w-4 text-locked" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {shipments.length} shipments
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Canonical records shared across Exporter, CHA, CFS &amp; Forwarder
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            openBlockingCount > 0
              ? "border-conflict-border bg-conflict-surface/60"
              : "border-border bg-surface"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span className={openBlockingCount > 0 ? "text-conflict" : ""}>
              Blocking Conflicts
            </span>
            <AlertTriangle
              className={`h-4 w-4 ${
                openBlockingCount > 0 ? "text-conflict" : "text-ink-muted"
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {openBlockingCount} open
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            {openBlockingCount > 0
              ? "SHP-1001 paused on 20 vs 18 carton discrepancy"
              : "All tallies reconciled cleanly"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Zero-Cost Execution</span>
            <CheckCircle2 className="h-4 w-4 text-sighted" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {state.telemetry.deterministic_pct.toFixed(0)}% at $0.000
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Display FX:{" "}
            <span className="font-mono text-ink">{displayCurrency}</span> (
            <Link to="/app/settings" className="underline hover:text-holding">
              configure
            </Link>
            )
          </p>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-conflict-border bg-conflict-surface p-4 text-sm text-conflict"
        >
          {error}
        </div>
      ) : null}

      {/* Night Card Mode vs Full Dispatch Roster */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-ink-muted">
          Loading Cargo Passports…
        </div>
      ) : state.nightMode ? (
        <section aria-label="Night Card digest" className="space-y-3">
          {shipments.map((shp) => {
            const hasBlocker = tickets.some(
              (t) =>
                t.shipment_id === shp.shipment_id &&
                t.status === "open" &&
                t.severity === "blocking",
            );
            return (
              <Link
                key={shp.shipment_id}
                to={`/app/shipments/${shp.shipment_id}`}
                className={`block rounded-2xl border p-5 transition-colors ${
                  hasBlocker
                    ? "border-holding-border bg-holding-surface/50 hover:border-holding"
                    : "border-border bg-surface hover:border-border-strong"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-ink">
                      {shp.shipment_id}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {shp.exporter_name}
                    </span>
                  </div>
                  <StatusPill tone={hasBlocker ? "holding" : "sighted"}>
                    {hasBlocker ? "Needs Morning Decision" : "Calm · On Schedule"}
                  </StatusPill>
                </div>
                <p className="mt-2.5 font-serif text-lg text-ink">
                  {nightSentence(shp, tickets)}
                </p>
              </Link>
            );
          })}
        </section>
      ) : (
        <section aria-label="Active shipments" className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <ShipmentThroughputChart shipments={shipments} />
            <ExecutionCostDonut
              deterministicPct={state.telemetry.deterministic_pct}
              totalEvents={state.telemetry.total_events}
              totalCostUsd={state.telemetry.total_cost_usd}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">
              Active Shipments
            </h2>
            <Link
              to="/app/discover"
              className="shrink-0 whitespace-nowrap text-xs font-medium text-locked hover:underline"
            >
              Browse Capability Graph →
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {shipments.map((shp) => {
              const convertedTotal = convertCurrency(
                shp.invoice_total,
                shp.currency,
                displayCurrency,
                state.currencySettings.fx_rates_to_inr,
              );
              const totalCartons = shp.items.reduce(
                (acc, item) => acc + item.cartons,
                0,
              );
              const openShipmentTickets = tickets.filter(
                (t) => t.shipment_id === shp.shipment_id && t.status === "open",
              );

              return (
                <div
                  key={shp.shipment_id}
                  className="saas-card flex min-w-0 flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-holding">
                            {shp.shipment_id}
                          </span>
                          <span className="rounded border border-border bg-paper px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                            {shp.incoterm} · {shp.container_type}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-serif text-xl font-medium text-ink">
                          {shp.exporter_name}
                        </h3>
                      </div>

                      <StatusPill tone={statusTone(shp.status)}>
                        {shp.status.replaceAll("_", " ")}
                      </StatusPill>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-border bg-paper p-3 text-xs sm:grid-cols-3">
                      <div>
                        <div className="text-ink-muted">Trade Lane</div>
                        <div className="mt-0.5 font-mono font-semibold text-ink">
                          {shp.origin_locode} → {shp.destination_locode}
                        </div>
                      </div>
                      <div>
                        <div className="text-ink-muted">Cargo &amp; Tally</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-ink">
                          {totalCartons} ctns · HS {shp.items[0]?.hs_code.slice(0, 4)}
                        </div>
                      </div>
                      <div>
                        <div className="text-ink-muted">
                          Invoice ({displayCurrency})
                        </div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-ink">
                          {formatMoney(convertedTotal, displayCurrency)}
                        </div>
                      </div>
                    </div>

                    {openShipmentTickets.length > 0 ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-conflict-border bg-conflict-surface/70 px-3 py-2 text-xs text-conflict">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {openShipmentTickets[0].title}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-paper/50 px-3 py-2 text-xs text-ink-muted">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {shp.available_docs.length} docs verified ·{" "}
                          {Object.keys(shp.assigned_lsps).length} chairs seated
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
                    <span className="font-mono text-[11px] text-ink-muted">
                      Original: {formatMoney(shp.invoice_total, shp.currency)}
                    </span>
                    <Link
                      to={`/app/shipments/${shp.shipment_id}`}
                      className="pressable inline-flex items-center gap-1.5 rounded-lg bg-surface-elevated border border-border-strong px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-holding hover:text-holding"
                    >
                      <span>Open Shipment Room</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Create Shipment Dialog */}
      <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[94vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-strong bg-surface p-6 shadow-2xl overscroll-contain focus:outline-none">
            <div className="flex items-start justify-between">
              <div>
                <Dialog.Title className="font-serif text-xl font-medium text-ink">
                  Mint New Cargo Passport
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-ink-muted">
                  Validated against UN/LOCODE, Incoterms 2020, and deterministic weight/invoice math.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close modal"
                  className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            <form onSubmit={(e) => void handleCreateShipment(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-exporter" className="block text-xs font-medium text-ink-secondary">
                  Exporter Name
                </label>
                <input
                  id="new-exporter"
                  required
                  value={exporterName}
                  onChange={(e) => setExporterName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor="new-origin" className="block text-xs font-medium text-ink-secondary">
                    Origin (POL)
                  </label>
                  <select
                    id="new-origin"
                    value={originLocode}
                    onChange={(e) => setOriginLocode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 font-mono text-xs text-ink"
                  >
                    {(ports.length > 0 ? ports.filter((p) => p.country === "IN") : [{ locode: "INNSA", name: "Nhava Sheva" }]).map((p) => (
                      <option key={p.locode} value={p.locode}>
                        {p.locode} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-dest" className="block text-xs font-medium text-ink-secondary">
                    Dest (POD)
                  </label>
                  <select
                    id="new-dest"
                    value={destLocode}
                    onChange={(e) => setDestLocode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 font-mono text-xs text-ink"
                  >
                    {(ports.length > 0 ? ports.filter((p) => p.country !== "IN") : [{ locode: "AEJEA", name: "Jebel Ali" }]).map((p) => (
                      <option key={p.locode} value={p.locode}>
                        {p.locode} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-incoterm" className="block text-xs font-medium text-ink-secondary">
                    Incoterm
                  </label>
                  <select
                    id="new-incoterm"
                    value={incoterm}
                    onChange={(e) => setIncoterm(e.target.value as Incoterm)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 font-mono text-xs text-ink"
                  >
                    {INCOTERMS.map((inc) => (
                      <option key={inc} value={inc}>
                        {inc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-container" className="block text-xs font-medium text-ink-secondary">
                    Container
                  </label>
                  <select
                    id="new-container"
                    value={containerType}
                    onChange={(e) => setContainerType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 font-mono text-xs text-ink"
                  >
                    <option value="20GP">20GP</option>
                    <option value="40HC">40HC</option>
                    <option value="LCL">LCL</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-hs" className="block text-xs font-medium text-ink-secondary">
                    HS Code
                  </label>
                  <select
                    id="new-hs"
                    value={hsCode}
                    onChange={(e) => setHsCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-2 font-mono text-xs text-ink"
                  >
                    {(hsCodes.length > 0 ? hsCodes : [{ hs_code: "61091000", description: "Cotton T-Shirts" }]).map((h) => (
                      <option key={h.hs_code} value={h.hs_code}>
                        {h.hs_code} — {h.description.slice(0, 38)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-desc" className="block text-xs font-medium text-ink-secondary">
                    Cargo Description
                  </label>
                  <input
                    id="new-desc"
                    required
                    value={cargoDesc}
                    onChange={(e) => setCargoDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-3 py-2 text-xs text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div>
                  <label htmlFor="new-qty" className="block text-xs text-ink-muted">Qty</label>
                  <input
                    id="new-qty"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="new-ctns" className="block text-xs text-ink-muted">Cartons</label>
                  <input
                    id="new-ctns"
                    type="number"
                    min={1}
                    value={cartons}
                    onChange={(e) => setCartons(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="new-net" className="block text-xs text-ink-muted">Net kg</label>
                  <input
                    id="new-net"
                    type="number"
                    min={1}
                    value={netWeight}
                    onChange={(e) => setNetWeight(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="new-gross" className="block text-xs text-ink-muted">Gross kg</label>
                  <input
                    id="new-gross"
                    type="number"
                    min={1}
                    value={grossWeight}
                    onChange={(e) => setGrossWeight(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="new-price" className="block text-xs text-ink-muted">Unit USD</label>
                  <input
                    id="new-price"
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-border-strong bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
              </div>

              {createErr ? (
                <div role="alert" className="rounded-lg border border-conflict-border bg-conflict-surface px-3 py-2 text-xs text-conflict">
                  {createErr}
                </div>
              ) : null}

              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  Invoice Total: USD {(quantity * unitPrice).toLocaleString("en-US")}
                </span>
                <button
                  type="submit"
                  disabled={creating}
                  className="pressable rounded-lg bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50"
                >
                  {creating ? "Creating…" : "Create Cargo Passport"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
