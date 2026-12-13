import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ChevronRight, Package, Plus, Search } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

export function ShipmentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { shipments, conflicts, setNewShipmentOpen } = useWorkspace();

  const [filterTab, setFilterTab] = useState<"active" | "delivered" | "all">("all");
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return shipments.filter((s) => {
      if (filterTab === "active" && s.status === "DELIVERED") return false;
      if (filterTab === "delivered" && s.status !== "DELIVERED") return false;
      if (tokens.length === 0) return true;
      const itemsText = s.items.map((i) => `${i.description} ${i.hs_code}`).join(" ");
      const hay = `${s.shipment_id} ${s.exporter_name} ${s.origin_locode} ${s.origin_name ?? ""} ${s.destination_locode} ${s.destination_name ?? ""} ${s.incoterm} ${s.status} ${s.stage_label ?? ""} ${itemsText}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }, [shipments, filterTab, query]);

  const activeCount = shipments.filter((s) => s.status !== "DELIVERED").length;
  const openConflictShipmentIds = new Set(
    conflicts.filter((c) => c.status === "open").map((c) => c.shipment_id)
  );

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl leading-none text-ink tracking-tight">
            Shipments
          </h1>
          <p className="mt-1.5 text-xs text-muted-light">
            {shipments.length} Cargo Passports in database · {activeCount} active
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

      <div className="rounded-2xl border border-border-light bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-light">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-light" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by shipment ID, exporter, port, HS code..."
              className="sutra-focus w-full rounded-xl border border-border-light bg-ivory-surface pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted-light"
            />
          </div>

          <div className="inline-flex rounded-xl border border-border-light bg-ivory-surface p-0.5 self-start sm:self-auto">
            {(
              [
                { id: "all", label: `All (${shipments.length})` },
                { id: "active", label: `Active (${activeCount})` },
                { id: "delivered", label: "Delivered" },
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

        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Package className="mx-auto h-7 w-7 text-muted-light" />
            <p className="text-sm font-semibold text-ink">No shipments match "{query}"</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilterTab("all");
              }}
              className="text-xs font-semibold text-zari hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="text-[11px] text-muted-light border-b border-border-light">
                  <th className="py-2.5 font-medium">Shipment</th>
                  <th className="py-2.5 font-medium">Exporter &amp; Cargo</th>
                  <th className="py-2.5 font-medium">Lane</th>
                  <th className="py-2.5 font-medium">Stage</th>
                  <th className="py-2.5 font-medium">Baton / Value</th>
                  <th className="py-2.5 w-6" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light/70 text-xs">
                {filtered.map((s) => {
                  const isDelivered = s.status === "DELIVERED";
                  const hasConflict = openConflictShipmentIds.has(s.shipment_id);
                  const totalCartons = s.items.reduce((acc, i) => acc + i.cartons, 0);
                  return (
                    <tr
                      key={s.shipment_id}
                      onClick={() => navigate(`/app/shipments/${s.shipment_id}`)}
                      className="cursor-pointer hover:bg-ivory/60 transition-colors"
                    >
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-ink">{s.shipment_id}</span>
                          {hasConflict && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EE] px-2 py-0.5 text-[10px] font-semibold text-[#C94435]">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Conflict
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-muted-light">{s.container_type}</p>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-semibold text-ink">{s.exporter_name}</p>
                        <p className="text-[10.5px] text-muted-light truncate max-w-[240px]">
                          {s.items[0]?.description} · {totalCartons} ctns · HS {s.items[0]?.hs_code}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 font-medium text-ink whitespace-nowrap">
                        {s.origin_name ?? s.origin_locode} → {s.destination_name ?? s.destination_locode}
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
                      <td className="py-3.5 pr-2">
                        <p className="font-semibold text-ink">{s.baton_holder ?? s.exporter_name}</p>
                        <p className="text-[10.5px] font-mono text-muted-light">
                          {s.currency} {(s.invoice_total ?? 0).toLocaleString("en-US")}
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
        )}
      </div>
    </div>
  );
}
