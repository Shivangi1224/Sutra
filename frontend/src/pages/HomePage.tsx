import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  FileWarning,
  Lock,
  Moon,
  Plus,
  Truck,
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import {
  ExecutionCostDonut,
  ShipmentThroughputChart,
} from "../components/AnalyticsCharts";

export function HomePage() {
  const navigate = useNavigate();
  const {
    shipments,
    tickets,
    events,
    chaseMessagesSaved,
    totalEventsCount,
    deterministicPct,
    totalCostUsd,
    requestRecount,
    setNewShipmentOpen,
  } = useWorkspace();

  const [filterTab, setFilterTab] = useState<"active" | "delivered" | "all">("active");
  const [dismissedTicketIds, setDismissedTicketIds] = useState<string[]>([]);

  const filteredShipments = shipments.filter((s) => {
    if (filterTab === "active") return s.status !== "DELIVERED";
    if (filterTab === "delivered") return s.status === "DELIVERED";
    return true;
  });

  const visibleTickets = tickets.filter((t) => !dismissedTicketIds.includes(t.ticket_id));

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-none text-ink tracking-tight">
            Export Dispatch Overview
          </h1>
          <p className="mt-1.5 text-xs text-muted-light">
            Sunday 13 December · {shipments.filter((s) => s.status !== "DELIVERED").length} active shipments
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNewShipmentOpen(true)}
          className="sutra-press sutra-focus inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-zari px-4 py-2.5 text-xs font-bold text-ink shadow-xs hover:bg-[#f9c75d]"
        >
          <Plus className="h-3.5 w-3.5" />
          New shipment
        </button>
      </div>

      {/* Night Card */}
      <div className="rounded-2xl bg-midnight-grid px-5 sm:px-6 py-5 text-ivory border border-ivory/10 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-4 max-w-[600px]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zari/15 text-zari">
            <Moon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] text-muted-dark">Night card · 8:00 pm</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl leading-tight text-ivory">
              Nothing needs you tonight.
            </h2>
            <p className="mt-1 text-xs text-muted-dark leading-relaxed">
              Three shipments are moving. Global Customs hasn’t accepted the{" "}
              <span className="font-mono text-ivory">SHP-1001</span> baton yet, so Sutra
              will nudge them at 9 am. You don’t have to.
            </p>
          </div>
        </div>

        <div className="md:text-right shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-ivory/10">
          <p className="font-mono text-4xl sm:text-5xl font-bold text-zari tabular-nums leading-none">
            {chaseMessagesSaved}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-dark max-w-[160px] md:ml-auto">
            chase messages you didn’t have to send this week.
          </p>
        </div>
      </div>

      {/* Analytics Graphs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ShipmentThroughputChart shipments={shipments} />
        <ExecutionCostDonut
          deterministicPct={deterministicPct}
          totalEvents={totalEventsCount}
          totalCostUsd={totalCostUsd}
        />
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Shipments table + Latest log */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-2xl border border-border-light bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-light">
              <h2 className="text-sm font-bold text-ink">Your shipments</h2>
              <div className="inline-flex rounded-xl border border-border-light bg-ivory-surface p-0.5">
                {(
                  [
                    { id: "active", label: "Active" },
                    { id: "delivered", label: "Delivered" },
                    { id: "all", label: "All" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      filterTab === tab.id
                        ? "bg-ink text-ivory"
                        : "text-muted-light hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="text-[11px] text-muted-light border-b border-border-light">
                    <th className="py-2.5 font-medium">Shipment</th>
                    <th className="py-2.5 font-medium">Lane</th>
                    <th className="py-2.5 font-medium">Stage</th>
                    <th className="py-2.5 font-medium">Cut-off</th>
                    <th className="py-2.5 font-medium">Holding the baton</th>
                    <th className="py-2.5 w-6" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light/70 text-xs">
                  {filteredShipments.map((s) => {
                    const isWaiting = s.baton_note?.toLowerCase().includes("waiting");
                    const isDelivered = s.status === "DELIVERED";
                    return (
                      <tr
                        key={s.shipment_id}
                        onClick={() => navigate(`/app/shipments/${s.shipment_id}`)}
                        className="cursor-pointer hover:bg-ivory/60 transition-colors"
                      >
                        <td className="py-3.5 pr-3">
                          <p className="font-mono font-bold text-ink">{s.shipment_id}</p>
                          <p className="text-[10.5px] text-muted-light">
                            {s.container_type}
                          </p>
                        </td>
                        <td className="py-3.5 pr-3 font-medium text-ink">
                          {s.origin_name ?? s.origin_locode} →{" "}
                          {s.destination_name ?? s.destination_locode}
                        </td>
                        <td className="py-3.5 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              isDelivered
                                ? "bg-verified/15 text-[#0B6D5E]"
                                : s.status === "VESSEL_SAILED"
                                ? "bg-lens/12 text-lens"
                                : "bg-zari/20 text-[#9B6B08]"
                            }`}
                          >
                            {s.stage_label ?? s.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-3 font-mono font-semibold text-ink tabular-nums">
                          {s.cutoff_label ?? "—"}
                        </td>
                        <td className="py-3.5 pr-2">
                          <p className="font-semibold text-ink">{s.baton_holder}</p>
                          <p
                            className={`text-[10.5px] font-medium ${
                              isWaiting ? "text-[#B87B06]" : "text-[#0B8A75]"
                            }`}
                          >
                            {s.baton_note}
                          </p>
                        </td>
                        <td className="py-3.5 text-right text-muted-light">
                          <ChevronRight className="h-4 w-4 inline" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Latest on SHP-1001 */}
          <div className="rounded-2xl border border-border-light bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-border-light">
              <h2 className="text-sm font-bold text-ink">Latest on SHP-1001</h2>
              <span className="text-[11px] text-muted-light">
                Everyone sees the same log
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {events.slice(0, 4).map((evt) => (
                <div
                  key={evt.event_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-light/80 bg-ivory-surface px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {evt.tone === "conflict" ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-conflict" />
                    ) : evt.tone === "verified" ? (
                      <Truck className="h-3.5 w-3.5 shrink-0 text-[#0B8A75]" />
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-lens" />
                    )}
                    <p className="text-ink truncate">{evt.summary}</p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-light shrink-0">
                    {evt.time_label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Needs you + Reverse cut-off + Free meter */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-border-light bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">Needs you</h2>
              <span className="rounded-full bg-[#FFF0EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#C94435]">
                {visibleTickets.length} open
              </span>
            </div>

            <div className="mt-3.5 space-y-3">
              {visibleTickets.map((t) => (
                <motion.div
                  key={t.ticket_id}
                  layout
                  className="rounded-xl border border-border-light bg-ivory-surface p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {t.severity === "blocking" ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-conflict shrink-0" />
                      ) : t.severity === "warning" ? (
                        <FileWarning className="h-3.5 w-3.5 text-zari shrink-0" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-ink shrink-0" />
                      )}
                      <h3 className="text-xs font-bold text-ink">{t.title}</h3>
                    </div>
                    <span className="font-mono text-[10px] text-muted-light">
                      {t.shipment_id}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-muted-light leading-relaxed">
                    {t.description}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (t.ticket_id === "TKT-1001-01") {
                          requestRecount();
                        } else if (t.ticket_id === "TKT-1001-02") {
                          navigate("/app/documents");
                        } else {
                          navigate("/app/quotes");
                        }
                      }}
                      className="sutra-press rounded-lg bg-ink px-3 py-1.5 text-[11px] font-semibold text-ivory"
                    >
                      {t.primary_action}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedTicketIds((prev) => [...prev, t.ticket_id])
                      }
                      className="sutra-press rounded-lg border border-border-light bg-white px-2.5 py-1.5 text-[11px] font-medium text-muted-light hover:text-ink"
                    >
                      Later
                    </button>
                  </div>
                </motion.div>
              ))}
              {visibleTickets.length === 0 && (
                <p className="text-xs text-muted-light py-2">
                  All coordination tickets reviewed.
                </p>
              )}
            </div>
          </div>

          {/* Reverse cut-off clock */}
          <Link
            to="/app/shipments/SHP-1001"
            className="block rounded-2xl border border-border-light bg-white p-5 hover:border-ink/30 transition-colors"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <Clock className="h-3.5 w-3.5 text-zari" />
                Reverse cut-off clock
              </span>
              <span className="font-mono text-[10.5px] text-muted-light">SHP-1001</span>
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-ink tabular-nums">
              2d 05h
            </p>
            <p className="mt-1 text-[11px] text-muted-light">
              until SafeStore CFS gate closes, Wed 16 Dec, 18:00 IST
            </p>
            <div className="mt-3 h-2 w-full rounded-full bg-ivory overflow-hidden flex">
              <div className="h-full w-[42%] bg-zari" />
              <div className="h-full w-[26%] bg-zari/45" />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-muted-light">
              <span>Pickup</span>
              <span>Customs filing</span>
              <span>Gate</span>
            </div>
          </Link>

          {/* Today's events at $0.000 */}
          <div className="rounded-2xl border border-border-light bg-white p-5">
            <p className="text-xs font-semibold text-ink">Today’s events at $0.000</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                  {deterministicPct}%
                </p>
                <p className="text-[10.5px] text-muted-light">
                  ${totalCostUsd.toFixed(3)} spent across {totalEventsCount} events
                </p>
              </div>
              <div className="w-28 h-2.5 rounded-full bg-ivory overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-verified to-zari"
                  style={{ width: `${deterministicPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-muted-light">Sample data for design purposes.</p>
    </div>
  );
}
