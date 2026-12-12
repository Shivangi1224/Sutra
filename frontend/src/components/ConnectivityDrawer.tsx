import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  MessageSquareText,
  Radio,
  Send,
  Webhook,
  X,
} from "lucide-react";
import type {
  AgentEvent,
  ChannelType,
  CoordinationTicket,
  PasteConfirmProposal,
  ServiceCategory,
  ShipmentStatus,
} from "@contracts/frontend_types";
import { api, ApiError } from "../lib/api";
import { useWorkspace } from "../context/WorkspaceContext";
import { StatusPill } from "./StatusPill";
import { formatIstDateTime } from "../lib/fx";

type DrawerTab = "whatsapp" | "logisys" | "csv" | "telemetry";

const SAMPLE_WHATSAPP_SNIPPETS = [
  {
    id: "wa-1",
    label: "Panvel Toll Delay (Hinglish)",
    companyId: "LSP-TR-001",
    shipmentId: "SHP-1001",
    text: "Bhai truck MH04-AB-1234 stuck at Panvel toll, 6 hr jam, JNPT gate-in delayed for SHP-1001",
  },
  {
    id: "wa-3",
    label: "SafeStore CFS Short Tally (18 ctns)",
    companyId: "LSP-WH-001",
    shipmentId: "SHP-1001",
    text: "SHP-1001 received at SafeStore CFS, counted 18 cartons only, 2 cartons short from MH04-AB-1234",
  },
  {
    id: "wa-leo",
    label: "CHA Shorthand ('leo granted')",
    companyId: "LSP-TR-001",
    shipmentId: "SHP-1001",
    text: "SHP-1001 leo granted at JNPT customs, docs cleared",
  },
];

const SAMPLE_CSV = `shipment_id,milestone_status,actor_role,vehicle_no,package_count,event_time_utc,idempotency_key
SHP-1001,CARTING,transporter,MH04-AB-1234,20,2026-12-12T08:15:00Z,csv-shp1001-carting-01
SHP-1001,CUSTOMS_FILED,customs_broker,,20,2026-12-12T09:40:00Z,csv-shp1001-customs-01
SHP-1001,LEO_GRANTED,customs_broker,,20,2026-12-12T11:10:00Z,csv-shp1001-leo-01
SHP-UNKNOWN,CARTING,transporter,MH12-ZZ-9999,twenty,2026-12-12T12:00:00Z,csv-bad-row-01`;

interface CsvRowReport {
  rowNum: number;
  shipmentId: string;
  milestone: string;
  packageCount: string;
  status: "imported" | "rejected";
  detail: string;
}

export function ConnectivityDrawer() {
  const { state, actions } = useWorkspace();
  const [tab, setTab] = useState<DrawerTab>("whatsapp");

  // WhatsApp Paste-to-Confirm state
  const [waText, setWaText] = useState(SAMPLE_WHATSAPP_SNIPPETS[0].text);
  const [waCompany, setWaCompany] = useState("LSP-TR-001");
  const [waProposal, setWaProposal] = useState<PasteConfirmProposal | null>(
    null,
  );
  const [waFeedback, setWaFeedback] = useState<string | null>(null);
  const [waLoading, setWaLoading] = useState(false);

  // Logi-Sys state
  const [logisysResult, setLogisysResult] = useState<string | null>(null);
  const [logisysExport, setLogisysExport] = useState<string | null>(null);
  const [logisysBusy, setLogisysBusy] = useState(false);

  // CSV batch state
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvReport, setCsvReport] = useState<CsvRowReport[]>([]);
  const [csvBusy, setCsvBusy] = useState(false);

  // Telemetry state
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [tickets, setTickets] = useState<CoordinationTicket[]>([]);
  const [loadingBus, setLoadingBus] = useState(false);

  const loadBus = async () => {
    setLoadingBus(true);
    try {
      const [evts, tkts] = await Promise.all([
        api.listEvents(),
        api.listTickets(),
      ]);
      setEvents(evts);
      setTickets(tkts);
      await actions.refreshTelemetry();
    } catch {
      // ignore transient error
    } finally {
      setLoadingBus(false);
    }
  };

  useEffect(() => {
    if (state.connectivityOpen) {
      void loadBus();
    }
  }, [state.connectivityOpen, state.telemetryVersion]);

  const handleAnalyzePaste = async () => {
    setWaLoading(true);
    setWaFeedback(null);
    try {
      const res = await api.pasteConfirm({
        raw_text: waText,
        company_id: waCompany,
        shipment_id: "SHP-1001",
      });
      setWaProposal(res);
    } catch (err) {
      setWaFeedback(
        err instanceof Error ? err.message : "Failed to parse message.",
      );
    } finally {
      setWaLoading(false);
    }
  };

  const handleConfirmPasteWrite = async () => {
    if (!waProposal) return;
    setWaLoading(true);
    setWaFeedback(null);
    try {
      const res = await api.ingestChannel({
        company_id: waCompany,
        shipment_id:
          typeof waProposal.proposed_fields.shipment_id === "string"
            ? waProposal.proposed_fields.shipment_id
            : "SHP-1001",
        channel: "whatsapp",
        raw_text: waProposal.raw_text,
      });
      setWaFeedback(
        `Confirmed & logged ${res.event_id} (${res.telemetry.execution_mode}, $${res.telemetry.estimated_cost_usd.toFixed(3)}).`,
      );
      await loadBus();
    } catch (err) {
      setWaFeedback(
        err instanceof Error ? err.message : "Could not confirm ingest.",
      );
    } finally {
      setWaLoading(false);
    }
  };

  const handlePushLogisysWebhook = async () => {
    setLogisysBusy(true);
    setLogisysResult(null);
    try {
      const res = await api.ingestChannel({
        company_id: "LSP-FF-001",
        shipment_id: "SHP-1001",
        channel: "logisys_webhook" as ChannelType,
        raw_payload: {
          job_no: "LS-EXP-2026-8841",
          milestone_code: "GATE_IN",
          locode: "INNSA",
          container_no: "MSCU4829104",
          event_time_utc: new Date().toISOString(),
          idempotency_key: `logisys-shp1001-gatein-${Date.now()}`,
        },
      });
      setLogisysResult(
        `Webhook ingested (${res.event_id}) via ${res.telemetry.rule_hit ?? "workflow_cache"} at $${res.telemetry.estimated_cost_usd.toFixed(3)}.`,
      );
      await loadBus();
    } catch (err) {
      setLogisysResult(
        err instanceof Error ? err.message : "Webhook simulation failed.",
      );
    } finally {
      setLogisysBusy(false);
    }
  };

  const handleExportLogisys = async () => {
    setLogisysBusy(true);
    try {
      const res = await api.exportLogisysJson("SHP-1001");
      setLogisysExport(JSON.stringify(res, null, 2));
    } catch (err) {
      setLogisysExport(
        err instanceof Error ? err.message : "Export failed.",
      );
    } finally {
      setLogisysBusy(false);
    }
  };

  const handleRunCsvImport = async () => {
    setCsvBusy(true);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setCsvBusy(false);
      return;
    }

    const reports: CsvRowReport[] = [];
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const [shipmentId, milestoneStatus, actorRole, vehicleNo, pkgRaw] = cols;
      const pkgNum = Number(pkgRaw);

      if (!shipmentId || shipmentId === "SHP-UNKNOWN" || !Number.isFinite(pkgNum)) {
        reports.push({
          rowNum: i,
          shipmentId: shipmentId || "MISSING",
          milestone: milestoneStatus || "UNKNOWN",
          packageCount: pkgRaw || "—",
          status: "rejected",
          detail: !Number.isFinite(pkgNum)
            ? `Invalid package_count "${pkgRaw}" (expected integer)`
            : `Unknown shipment_id "${shipmentId}"`,
        });
        continue;
      }

      try {
        await api.ingestChannel({
          company_id: "LSP-TR-001",
          shipment_id: shipmentId,
          channel: "logisys_csv",
          raw_payload: {
            shipment_id: shipmentId,
            milestone_status: milestoneStatus as ShipmentStatus,
            actor_role: (actorRole || "transporter") as ServiceCategory,
            vehicle_no: vehicleNo || null,
            package_count: pkgNum,
          },
        });
        reports.push({
          rowNum: i,
          shipmentId,
          milestone: milestoneStatus,
          packageCount: String(pkgNum),
          status: "imported",
          detail: "Deterministic CSV ingest ($0.000)",
        });
      } catch (err) {
        reports.push({
          rowNum: i,
          shipmentId,
          milestone: milestoneStatus,
          packageCount: pkgRaw,
          status: "rejected",
          detail: err instanceof ApiError ? err.message : "Ingest error",
        });
      }
    }

    setCsvReport(reports);
    setCsvBusy(false);
    await loadBus();
  };

  const tabs: Array<{ id: DrawerTab; label: string; icon: typeof Radio }> = [
    { id: "whatsapp", label: "WhatsApp Paste", icon: MessageSquareText },
    { id: "logisys", label: "Logi-Sys Webhook", icon: Webhook },
    { id: "csv", label: "CSV Batch", icon: FileSpreadsheet },
    { id: "telemetry", label: "EventBus & Cost", icon: Cpu },
  ];

  return (
    <Dialog.Root
      open={state.connectivityOpen}
      onOpenChange={actions.setConnectivityOpen}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby="connectivity-drawer-desc"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-border-strong bg-surface shadow-2xl overscroll-contain focus:outline-none"
        >
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div>
              <Dialog.Title className="font-serif text-xl font-semibold text-ink">
                Ambient Connectivity &amp; Agent Bus
              </Dialog.Title>
              <Dialog.Description
                id="connectivity-drawer-desc"
                className="mt-0.5 text-xs text-ink-muted"
              >
                Three Doors (WhatsApp Hinglish, Logi-Sys Webhook, CSV) + Live{" "}
                <code className="font-mono text-ink-secondary">AgentEventBus</code>{" "}
                &amp; <span className="font-mono text-sighted">$0.000</span> Cost Telemetry
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close connectivity drawer"
                className="pressable rounded-lg border border-border bg-surface-elevated p-2 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Telemetry strip */}
          <div className="grid grid-cols-3 gap-2 border-b border-border bg-paper/60 px-5 py-3">
            <div className="rounded-lg border border-border bg-surface px-3 py-2">
              <div className="text-[11px] text-ink-muted">Bus Events</div>
              <div className="font-mono text-base font-semibold tabular-nums text-ink">
                {state.telemetry.total_events}
              </div>
            </div>
            <div className="rounded-lg border border-sighted-border bg-sighted-surface px-3 py-2">
              <div className="text-[11px] text-sighted">Deterministic ($0.000)</div>
              <div className="font-mono text-base font-semibold tabular-nums text-sighted">
                {state.telemetry.deterministic_pct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface px-3 py-2">
              <div className="text-[11px] text-ink-muted">Total LLM Spend</div>
              <div className="font-mono text-base font-semibold tabular-nums text-ink">
                ${state.telemetry.total_cost_usd.toFixed(4)}
              </div>
            </div>
          </div>

          {/* Tab selector */}
          <div
            role="tablist"
            aria-label="Connectivity channels"
            className="flex gap-1 overflow-x-auto border-b border-border px-5 py-2"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`pressable inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    active
                      ? "border-holding-border bg-holding-surface text-holding"
                      : "border-transparent text-ink-muted hover:bg-surface-elevated hover:text-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {tab === "whatsapp" ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-ink-secondary">
                    Load real Hinglish / WhatsApp sample
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SAMPLE_WHATSAPP_SNIPPETS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setWaText(sample.text);
                          setWaCompany(sample.companyId);
                          setWaProposal(null);
                          setWaFeedback(null);
                        }}
                        className="pressable rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-xs text-ink-secondary hover:border-border-strong hover:text-ink"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wa-paste-input"
                    className="block text-xs font-medium text-ink-secondary"
                  >
                    Incoming WhatsApp / Email Text
                  </label>
                  <textarea
                    id="wa-paste-input"
                    rows={3}
                    value={waText}
                    onChange={(e) => setWaText(e.target.value)}
                    placeholder="Paste Hinglish or transporter WhatsApp update…"
                    className="mt-1.5 w-full rounded-xl border border-border-strong bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-holding focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAnalyzePaste()}
                    disabled={waLoading || !waText.trim()}
                    className="pressable inline-flex items-center gap-2 rounded-lg bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{waLoading ? "Extracting…" : "Extract Confirmable Chips"}</span>
                  </button>
                </div>

                {waProposal ? (
                  <div className="space-y-3 rounded-xl border border-border-strong bg-paper p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">
                        Proposed Fields (Human Confirmation Required)
                      </span>
                      <StatusPill tone="holding">Awaiting Confirmation</StatusPill>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(waProposal.proposed_fields).map(
                        ([key, val]) => (
                          <div
                            key={key}
                            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs"
                          >
                            <span className="text-ink-muted">{key}: </span>
                            <span className="font-mono font-medium text-ink">
                              {String(val)}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                    {waProposal.low_confidence_fields.length > 0 ? (
                      <div className="rounded-lg border border-conflict-border bg-conflict-surface px-3 py-2 text-xs text-conflict">
                        Low confidence fields:{" "}
                        <span className="font-mono">
                          {waProposal.low_confidence_fields.join(", ")}
                        </span>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleConfirmPasteWrite()}
                      disabled={waLoading}
                      className="pressable inline-flex items-center gap-2 rounded-lg border border-sighted-border bg-sighted-surface px-3.5 py-2 text-xs font-semibold text-sighted hover:brightness-110"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Confirm &amp; Write to EventBus</span>
                    </button>
                  </div>
                ) : null}

                {waFeedback ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-sighted-border bg-sighted-surface px-3.5 py-2.5 text-xs text-sighted"
                  >
                    {waFeedback}
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === "logisys" ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Simulates an idempotent Softlink <strong className="text-ink">Logi-Sys</strong>{" "}
                  webhook push using <code className="font-mono text-ink">WorkflowMappingStore</code>{" "}
                  (<code className="font-mono">job_no → shipment_id</code>,{" "}
                  <code className="font-mono">milestone_code → target_status</code>) at{" "}
                  <span className="font-mono text-sighted">$0.000</span>.
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePushLogisysWebhook()}
                    disabled={logisysBusy}
                    className="pressable inline-flex items-center gap-2 rounded-lg bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50"
                  >
                    <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{logisysBusy ? "Pushing…" : "Simulate Logi-Sys GATE_IN Webhook"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportLogisys()}
                    disabled={logisysBusy}
                    className="pressable inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-2 text-xs font-medium text-ink hover:border-locked"
                  >
                    <span>Preview SHP-1001 Logi-Sys Export</span>
                  </button>
                </div>

                {logisysResult ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-sighted-border bg-sighted-surface px-3.5 py-2.5 text-xs text-sighted"
                  >
                    {logisysResult}
                  </div>
                ) : null}

                {logisysExport ? (
                  <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-paper p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                    {logisysExport}
                  </pre>
                ) : null}
              </div>
            ) : null}

            {tab === "csv" ? (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Transporters without APIs send CSV updates. The deterministic parser accepts valid
                  rows (<span className="font-mono text-sighted">$0.000</span>) and isolates bad rows
                  (e.g. row 4: <code className="font-mono text-conflict">SHP-UNKNOWN / twenty</code>)
                  without halting the batch.
                </p>
                <label htmlFor="csv-batch-input" className="block text-xs font-medium text-ink-secondary">
                  CSV Payload (or upload a .csv file)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    aria-label="Upload transporter CSV file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void file.text().then(setCsvText);
                    }}
                    className="text-xs text-ink-muted file:mr-3 file:rounded-lg file:border file:border-border-strong file:bg-surface-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setCsvText(SAMPLE_CSV)}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs text-ink-muted hover:text-ink"
                  >
                    Reset Demo CSV
                  </button>
                </div>
                <textarea
                  id="csv-batch-input"
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-xl border border-border-strong bg-paper p-3 font-mono text-xs text-ink focus:border-holding focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleRunCsvImport()}
                  disabled={csvBusy}
                  className="pressable inline-flex items-center gap-2 rounded-lg bg-holding px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{csvBusy ? "Importing…" : "Run Deterministic CSV Import"}</span>
                </button>

                {csvReport.length > 0 ? (
                  <div className="space-y-2">
                    {csvReport.map((row) => (
                      <div
                        key={row.rowNum}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
                          row.status === "imported"
                            ? "border-sighted-border bg-sighted-surface/60"
                            : "border-conflict-border bg-conflict-surface/60"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-medium text-ink">
                            Row {row.rowNum} · {row.shipmentId} · {row.milestone} ({row.packageCount})
                          </div>
                          <div className="mt-0.5 text-ink-secondary">{row.detail}</div>
                        </div>
                        <StatusPill tone={row.status === "imported" ? "sighted" : "conflict"}>
                          {row.status === "imported" ? "Imported" : "Caught"}
                        </StatusPill>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === "telemetry" ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    Active Coordination Tickets ({tickets.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void loadBus()}
                    disabled={loadingBus}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs text-ink-muted hover:text-ink"
                  >
                    {loadingBus ? "Refreshing…" : "Refresh Bus"}
                  </button>
                </div>

                {tickets.length === 0 ? (
                  <p className="text-xs text-ink-muted">No coordination tickets yet.</p>
                ) : (
                  <div className="space-y-2">
                    {tickets.slice(0, 6).map((tkt) => (
                      <div
                        key={tkt.ticket_id}
                        className="rounded-xl border border-border bg-paper p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-ink-muted">
                            {tkt.ticket_id} · {tkt.shipment_id}
                          </span>
                          <StatusPill
                            tone={
                              tkt.severity === "blocking"
                                ? "conflict"
                                : tkt.severity === "warning"
                                  ? "holding"
                                  : "locked"
                            }
                          >
                            {tkt.severity}
                          </StatusPill>
                        </div>
                        <div className="mt-1 font-medium text-ink">{tkt.title}</div>
                        <p className="mt-0.5 text-ink-muted">{tkt.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink">
                    Live AgentEventBus Stream ({events.length})
                  </h3>
                  <div className="space-y-2">
                    {events.slice(0, 12).map((evt) => (
                      <div
                        key={evt.event_id}
                        className="rounded-xl border border-border bg-paper p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-ink">
                            {evt.event_type}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <StatusPill
                              tone={
                                evt.telemetry.execution_mode === "deterministic"
                                  ? "sighted"
                                  : "holding"
                              }
                            >
                              {evt.telemetry.execution_mode} · $
                              {evt.telemetry.estimated_cost_usd.toFixed(4)}
                            </StatusPill>
                          </div>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                          <span>
                            {evt.source_agent} → {evt.target_agent}
                          </span>
                          <span className="font-mono tabular-nums">
                            {evt.shipment_id} · {formatIstDateTime(evt.created_at)} IST
                          </span>
                        </div>
                        {evt.telemetry.rule_hit ? (
                          <div className="mt-1 font-mono text-[11px] text-locked">
                            rule: {evt.telemetry.rule_hit}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
