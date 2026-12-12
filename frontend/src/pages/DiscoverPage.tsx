import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  GitBranch,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type {
  LSPProfile,
  PartnerMatchResult,
  ServiceCategory,
} from "@contracts/frontend_types";
import { api, type CapabilityCheckResponse } from "../lib/api";
import { StatusPill } from "../components/StatusPill";
import { LspVarianceChart } from "../components/AnalyticsCharts";

const HS_CHAPTER_CHIPS = [
  { label: "All HS Chapters", prefix: "" },
  { label: "HS 08 · APEDA Perishables", prefix: "0804" },
  { label: "HS 29/38 · Chemicals", prefix: "2933" },
  { label: "HS 30 · GDP Pharma", prefix: "3004" },
  { label: "HS 6109 · Cotton Apparel", prefix: "6109" },
];

const CATEGORIES: Array<{ value: "" | ServiceCategory; label: string }> = [
  { value: "", label: "All Roles" },
  { value: "freight_forwarder", label: "Freight Forwarder" },
  { value: "customs_broker", label: "Customs Broker (CHA)" },
  { value: "transporter", label: "Transporter" },
  { value: "warehouse", label: "Warehouse / CFS" },
  { value: "shipping_line", label: "Shipping Line" },
];

const LANES = [
  { label: "All Lanes", origin: "", destination: "" },
  { label: "INNSA → AEJEA (Nhava Sheva → Jebel Ali)", origin: "INNSA", destination: "AEJEA" },
  { label: "INNSA → DEHAM (Nhava Sheva → Hamburg)", origin: "INNSA", destination: "DEHAM" },
  { label: "INMAA → DEHAM (Chennai → Hamburg)", origin: "INMAA", destination: "DEHAM" },
  { label: "INMUN → AEJEA (Mundra → Jebel Ali)", origin: "INMUN", destination: "AEJEA" },
];

function parseNaturalQuery(text: string): {
  origin: string;
  destination: string;
  category: ServiceCategory;
  container: string;
  cargo: string;
} {
  const lower = text.toLowerCase();
  const origin = lower.includes("mundra") || lower.includes("inmun")
    ? "INMUN"
    : lower.includes("chennai") || lower.includes("inmaa")
      ? "INMAA"
      : "INNSA";
  const destination = lower.includes("hamburg") || lower.includes("deham")
    ? "DEHAM"
    : lower.includes("new york") || lower.includes("usnyc")
      ? "USNYC"
      : "AEJEA";
  const category: ServiceCategory =
    lower.includes("cha") || lower.includes("customs")
      ? "customs_broker"
      : lower.includes("truck") || lower.includes("transport")
        ? "transporter"
        : lower.includes("cfs") || lower.includes("warehouse")
          ? "warehouse"
          : "freight_forwarder";
  const container = lower.includes("40hc") ? "40HC" : "20GP";
  const cargo = lower.includes("pharma")
    ? "pharma"
    : lower.includes("spice") || lower.includes("mango")
      ? "spices"
      : lower.includes("auto")
        ? "auto_parts"
        : "textiles";
  return { origin, destination, category, container, cargo };
}

export function DiscoverPage() {
  const [lsps, setLsps] = useState<LSPProfile[]>([]);
  const [capCheck, setCapCheck] = useState<CapabilityCheckResponse | null>(null);
  const [matches, setMatches] = useState<PartnerMatchResult[]>([]);
  const [nlpMeta, setNlpMeta] = useState<{
    lane: string;
    mode: string;
    model: string;
  } | null>(null);
  const [hsPrefix, setHsPrefix] = useState("");
  const [category, setCategory] = useState<"" | ServiceCategory>("");
  const [laneIdx, setLaneIdx] = useState(0);
  const [itemizedOnly, setItemizedOnly] = useState(false);
  const [certFilter, setCertFilter] = useState("");
  const [nlpQuery, setNlpQuery] = useState(
    "Need AEO forwarder from INNSA to AEJEA for 20GP cotton textiles (HS 6109)",
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedGraphLsp, setSelectedGraphLsp] = useState<LSPProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);

  const selectedLane = LANES[laneIdx];

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        origin: selectedLane.origin || undefined,
        destination: selectedLane.destination || undefined,
        category: category || undefined,
        hs_prefix: hsPrefix || undefined,
        cert: certFilter || undefined,
        surcharges_itemized: itemizedOnly ? true : undefined,
      };
      const [list, cap] = await Promise.all([
        api.listLsps(params),
        api.checkCapabilityGraph({
          origin: params.origin,
          destination: params.destination,
          category: params.category,
          hs_prefix: params.hs_prefix,
          cert: params.cert,
        }),
      ]);
      setLsps(list);
      setCapCheck(cap);
      if (list.length > 0) {
        setSelectedGraphLsp((prev) =>
          prev && list.some((l) => l.lsp_id === prev.lsp_id) ? prev : list[0],
        );
        setCompareIds((prev) => {
          const valid = prev.filter((id) => list.some((l) => l.lsp_id === id));
          if (valid.length >= 2) return valid;
          return list.slice(0, Math.min(3, list.length)).map((l) => l.lsp_id);
        });
      } else {
        setSelectedGraphLsp(null);
      }
    } finally {
      setLoading(false);
    }
  }, [
    selectedLane.origin,
    selectedLane.destination,
    category,
    hsPrefix,
    certFilter,
    itemizedOnly,
  ]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleSmartMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatching(true);
    try {
      const res = await api.matchPartnersNlp({
        query: nlpQuery,
        shipment_id: "SHP-1001",
        hs_chapter: hsPrefix || undefined,
      });
      setMatches(res.matches);
      setNlpMeta({
        lane: `${res.parsed_rfq.origin_locode} → ${res.parsed_rfq.destination_locode} (${res.parsed_rfq.container_type})`,
        mode: res.telemetry.execution_mode,
        model: res.telemetry.model_name,
      });
    } catch {
      const parsed = parseNaturalQuery(nlpQuery);
      const fallback = await api.matchPartners({
        shipment_id: "SHP-1001",
        origin_locode: parsed.origin,
        destination_locode: parsed.destination,
        service_category: parsed.category,
        container_type: parsed.container,
        cargo_category: parsed.cargo,
      });
      setMatches(fallback);
      setNlpMeta(null);
    } finally {
      setMatching(false);
    }
  };

  const toggleCompare = (lspId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(lspId)) return prev.filter((id) => id !== lspId);
      if (prev.length >= 4) return [...prev.slice(1), lspId];
      return [...prev, lspId];
    });
  };

  const comparedLsps = useMemo(
    () =>
      compareIds
        .map((id) => lsps.find((l) => l.lsp_id === id))
        .filter((item): item is LSPProfile => Boolean(item)),
    [compareIds, lsps],
  );

  const lowestVariance = useMemo(
    () =>
      comparedLsps.length > 0
        ? Math.min(...comparedLsps.map((l) => l.quote_variance_pct))
        : 0,
    [comparedLsps],
  );
  const bestSla = useMemo(
    () =>
      comparedLsps.length > 0
        ? Math.max(...comparedLsps.map((l) => l.avg_sla_score))
        : 0,
    [comparedLsps],
  );
  const maxDetention = useMemo(
    () =>
      comparedLsps.length > 0
        ? Math.max(...comparedLsps.map((l) => l.free_detention_days))
        : 0,
    [comparedLsps],
  );

  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-6">
        <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          Verified Partner Discovery &amp; Capability Graph
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-ink-secondary">
          Matches logistics partners by proven HS Chapter clearances,
          Quote-to-Invoice Variance %, free detention days, and upfront
          surcharge hygiene — never generic directories.
        </p>

        {/* NLP Smart Match Input */}
        <form
          onSubmit={(e) => void handleSmartMatch(e)}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        >
          <label htmlFor="nlp-match-input" className="sr-only">
            Natural language partner match query
          </label>
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="nlp-match-input"
              value={nlpQuery}
              onChange={(e) => setNlpQuery(e.target.value)}
              placeholder="Describe lane, container, HS chapter, or certification…"
              className="w-full rounded-xl border border-border-strong bg-surface py-2.5 pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-holding focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={matching}
            className="pressable inline-flex items-center justify-center gap-2 rounded-xl bg-holding px-5 py-2.5 text-xs font-semibold text-paper disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{matching ? "Matching…" : "Run Smart Match"}</span>
          </button>
        </form>

        {/* Why-Matched Results */}
        {matches.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-locked-border bg-locked-surface/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-locked">
                <span>Smart Match Why-Matched Breakdown ({matches.length} scored)</span>
                {nlpMeta ? (
                  <span className="rounded-md border border-locked-border bg-surface px-2 py-0.5 font-mono text-[11px] font-normal text-ink-secondary">
                    {nlpMeta.lane} · {nlpMeta.mode} ({nlpMeta.model})
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setMatches([])}
                className="text-xs text-ink-muted hover:text-ink"
              >
                Clear
              </button>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {matches.slice(0, 3).map((m) => (
                <div
                  key={m.lsp.lsp_id}
                  className="rounded-xl border border-border bg-paper p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">
                      {m.lsp.company_name}
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-sighted tabular-nums">
                      {m.match_score.toFixed(1)} pts
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.deterministic_reasons.slice(0, 4).map((reason) => (
                      <span
                        key={reason}
                        className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-ink-secondary"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                  {m.ai_tradeoff_summary ? (
                    <p className="mt-2 text-[11px] text-holding">
                      {m.ai_tradeoff_summary}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* HS Chapter & Capability Filters */}
      <section aria-label="Partner filters" className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {HS_CHAPTER_CHIPS.map((chip) => {
            const active = hsPrefix === chip.prefix;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setHsPrefix(chip.prefix)}
                className={`pressable rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                  active
                    ? "border-holding-border bg-holding-surface text-holding"
                    : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="filter-category">Service category</label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as "" | ServiceCategory)}
            className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink"
          >
            {CATEGORIES.map((c) => (
              <option key={c.label} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filter-lane">Trade lane</label>
          <select
            id="filter-lane"
            value={laneIdx}
            onChange={(e) => setLaneIdx(Number(e.target.value))}
            className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink"
          >
            {LANES.map((l, idx) => (
              <option key={l.label} value={idx}>
                {l.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="filter-cert">Certification</label>
          <select
            id="filter-cert"
            value={certFilter}
            onChange={(e) => setCertFilter(e.target.value)}
            className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink"
          >
            <option value="">All Certifications</option>
            <option value="AEO">AEO Certified</option>
            <option value="APEDA">APEDA Cold-Chain</option>
            <option value="GDP Pharma">GDP Pharma</option>
            <option value="IMDG">IMDG Hazmat</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink-secondary">
            <input
              type="checkbox"
              checked={itemizedOnly}
              onChange={(e) => setItemizedOnly(e.target.checked)}
              className="accent-holding"
            />
            <span>Itemized Surcharges Only</span>
          </label>
        </div>
      </section>

      {lsps.length > 0 ? <LspVarianceChart lsps={lsps} /> : null}

      {/* Capability Graph & Disqualification Gate */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-holding" aria-hidden="true" />
              <h2 className="font-serif text-lg font-medium text-ink">
                Capability Graph Inspector
              </h2>
            </div>
            {selectedGraphLsp ? (
              <span className="font-mono text-xs text-ink-muted">
                {selectedGraphLsp.lsp_id}
              </span>
            ) : null}
          </div>

          {selectedGraphLsp ? (
            <div className="mt-4">
              <svg
                viewBox="0 0 640 215"
                className="w-full h-auto rounded-xl border border-border bg-paper p-2"
                role="img"
                aria-label={`Capability graph for ${selectedGraphLsp.company_name}`}
              >
                {/* Edges from center LSP hub */}
                <line x1="176" y1="108" x2="324" y2="36" stroke="#CBD5E1" strokeWidth="1.5" />
                <line x1="176" y1="108" x2="324" y2="83" stroke="#CBD5E1" strokeWidth="1.5" />
                <line x1="176" y1="108" x2="324" y2="130" stroke="#CBD5E1" strokeWidth="1.5" />
                <line x1="176" y1="108" x2="324" y2="176" stroke="#CBD5E1" strokeWidth="1.5" />

                {/* Hub node */}
                <rect x="12" y="74" width="164" height="68" rx="10" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
                <text x="94" y="102" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="600">
                  {selectedGraphLsp.company_name.slice(0, 21)}
                </text>
                <text x="94" y="122" textAnchor="middle" fill="#1D4ED8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {selectedGraphLsp.service_category}
                </text>

                {/* Target capability nodes */}
                <rect x="320" y="18" width="308" height="36" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
                <text x="334" y="40" fill="#1D4ED8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  UN/LOCODE: {selectedGraphLsp.supported_locodes.slice(0, 4).join(", ")}
                </text>

                <rect x="320" y="65" width="308" height="36" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
                <text x="334" y="87" fill="#047857" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  Lanes: {selectedGraphLsp.trade_lanes.slice(0, 2).join(", ")}
                </text>

                <rect x="320" y="112" width="308" height="36" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
                <text x="334" y="134" fill="#0F172A" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  HS Track:{" "}
                  {Object.entries(selectedGraphLsp.hs_track_records)
                    .slice(0, 2)
                    .map(([hs, cnt]) => `HS${hs}(${cnt})`)
                    .join(" · ")}
                </text>

                <rect x="320" y="158" width="308" height="36" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
                <text x="334" y="180" fill="#B45309" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  Certs: {selectedGraphLsp.certifications.slice(0, 3).join(" · ")}
                </text>
              </svg>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-border bg-paper p-6 text-xs text-ink-muted">
              No partner matches the active capability filters.
            </div>
          )}
        </div>

        {/* Deterministic Disqualification Log */}
        <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-ink">
              Deterministic Gate
            </h2>
            {capCheck ? (
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {capCheck.eligible_count} eligible · {capCheck.disqualified_count} disqualified
              </span>
            ) : null}
          </div>
          <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
            {capCheck?.disqualified.length ? (
              capCheck.disqualified.slice(0, 6).map((item) => (
                <div
                  key={item.lsp_id}
                  className="rounded-xl border border-conflict-border/60 bg-conflict-surface/30 px-3 py-2 text-xs"
                >
                  <div className="font-medium text-ink">{item.company_name}</div>
                  <div className="mt-0.5 text-conflict">
                    {item.disqualification_reasons.join(" · ")}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-sighted-border bg-sighted-surface/40 p-3 text-xs text-sighted">
                All {capCheck?.eligible_count ?? 0} providers pass lane, HS
                chapter, and certification constraints.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Amazon-Style Side-by-Side Comparison Matrix */}
      {comparedLsps.length > 0 ? (
        <section
          aria-label="Side-by-side provider comparison"
          className="rounded-2xl border border-border-strong bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-holding" aria-hidden="true" />
              <h2 className="font-serif text-xl font-medium text-ink">
                Amazon-Style Side-by-Side Comparison ({comparedLsps.length})
              </h2>
            </div>
            <span className="text-xs text-ink-muted">
              Select up to 4 verified providers below to compare variance, free detention, and surcharges
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-3 pr-4 font-medium text-ink-muted">Metric</th>
                  {comparedLsps.map((lsp) => (
                    <th key={lsp.lsp_id} className="px-3 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-serif text-sm font-semibold text-ink">
                            {lsp.company_name}
                          </div>
                          <div className="font-mono text-[11px] text-ink-muted">
                            {lsp.service_category.replaceAll("_", " ")}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${lsp.company_name} from comparison`}
                          onClick={() => toggleCompare(lsp.lsp_id)}
                          className="rounded p-1 text-ink-muted hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">Quote-to-Invoice Variance</td>
                  {comparedLsps.map((lsp) => {
                    const isBest = lsp.quote_variance_pct === lowestVariance;
                    return (
                      <td key={lsp.lsp_id} className="px-3 py-3 font-mono">
                        <span className={isBest ? "font-semibold text-sighted" : "text-ink"}>
                          +{lsp.quote_variance_pct.toFixed(1)}%
                        </span>
                        {isBest ? (
                          <span className="ml-1.5 text-[10px] text-sighted">
                            Lowest drift
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">SLA &amp; On-Time Score</td>
                  {comparedLsps.map((lsp) => {
                    const isBest = lsp.avg_sla_score === bestSla;
                    return (
                      <td key={lsp.lsp_id} className="px-3 py-3 font-mono">
                        <span className={isBest ? "font-semibold text-sighted" : "text-ink"}>
                          {lsp.avg_sla_score.toFixed(1)}/100 ({Math.round(lsp.on_time_rate * 100)}%)
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">Free Detention Days</td>
                  {comparedLsps.map((lsp) => {
                    const isBest = lsp.free_detention_days === maxDetention;
                    return (
                      <td key={lsp.lsp_id} className="px-3 py-3 font-mono">
                        <span className={isBest ? "font-semibold text-locked" : "text-ink"}>
                          {lsp.free_detention_days} days free
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">Surcharge Disclosure</td>
                  {comparedLsps.map((lsp) => (
                    <td key={lsp.lsp_id} className="px-3 py-3">
                      <StatusPill tone={lsp.surcharges_itemized ? "sighted" : "holding"}>
                        {lsp.surcharges_itemized
                          ? "Itemized THC & BL"
                          : "Destination Actuals"}
                      </StatusPill>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">HS Chapter Track Record</td>
                  {comparedLsps.map((lsp) => (
                    <td key={lsp.lsp_id} className="px-3 py-3 font-mono text-ink-secondary">
                      {Object.entries(lsp.hs_track_records)
                        .slice(0, 3)
                        .map(([hs, count]) => `${count}× HS ${hs}`)
                        .join(" · ")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 text-ink-muted">Preferred Channel</td>
                  {comparedLsps.map((lsp) => (
                    <td key={lsp.lsp_id} className="px-3 py-3 font-mono text-ink">
                      {lsp.preferred_channel}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Verified Provider Cards */}
      <section aria-label="Verified provider directory">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium text-ink">
            Verified Partners ({lsps.length})
          </h2>
          {loading ? <span className="text-xs text-ink-muted">Filtering…</span> : null}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {lsps.map((lsp) => {
            const topHs = Object.entries(lsp.hs_track_records).sort(
              (a, b) => b[1] - a[1],
            )[0];
            const inCompare = compareIds.includes(lsp.lsp_id);
            const isSelectedGraph = selectedGraphLsp?.lsp_id === lsp.lsp_id;

            return (
              <div
                key={lsp.lsp_id}
                className={`rounded-2xl border bg-surface p-5 transition-colors ${
                  isSelectedGraph ? "border-holding-border" : "border-border"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-ink-muted">
                        {lsp.lsp_id}
                      </span>
                      <span className="rounded border border-border bg-paper px-2 py-0.5 text-[11px] text-ink-secondary">
                        {lsp.service_category.replaceAll("_", " ")}
                      </span>
                    </div>
                    <h3 className="mt-1 font-serif text-lg font-medium text-ink">
                      {lsp.company_name}
                    </h3>
                  </div>

                  <StatusPill
                    tone={lsp.quote_variance_pct <= 2.0 ? "sighted" : "holding"}
                  >
                    Avg. variance: +{lsp.quote_variance_pct.toFixed(1)}%
                  </StatusPill>
                </div>

                {/* Track record + surcharge strip */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {topHs ? (
                    <StatusPill
                      tone="locked"
                      icon={<ShieldCheck className="h-3 w-3" />}
                    >
                      {topHs[1]} verified clearances under HS {topHs[0]}
                    </StatusPill>
                  ) : null}
                  <StatusPill tone="neutral">
                    {lsp.free_detention_days}d free detention
                  </StatusPill>
                  <StatusPill
                    tone={lsp.surcharges_itemized ? "sighted" : "conflict"}
                    icon={
                      lsp.surcharges_itemized ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <ShieldAlert className="h-3 w-3" />
                      )
                    }
                  >
                    {lsp.surcharges_itemized
                      ? "Surcharges Itemized"
                      : "Surcharges Unitemized"}
                  </StatusPill>
                </div>

                <div className="mt-3 text-xs text-ink-muted">
                  Lanes:{" "}
                  <span className="font-mono text-ink-secondary">
                    {lsp.trade_lanes.slice(0, 4).join(", ")}
                  </span>
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  Certifications:{" "}
                  <span className="text-ink-secondary">
                    {lsp.certifications.join(" · ")}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="font-mono text-xs tabular-nums text-ink-secondary">
                    SLA {lsp.avg_sla_score.toFixed(1)} · {Math.round(lsp.on_time_rate * 100)}% on-time
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGraphLsp(lsp)}
                      className="pressable rounded-lg border border-border bg-paper px-3 py-1.5 text-xs text-ink-secondary hover:text-ink"
                    >
                      Inspect Graph
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(lsp.lsp_id)}
                      className={`pressable rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        inCompare
                          ? "border-holding-border bg-holding-surface text-holding"
                          : "border-border-strong bg-surface-elevated text-ink hover:border-holding"
                      }`}
                    >
                      {inCompare ? "In Compare" : "+ Compare"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
