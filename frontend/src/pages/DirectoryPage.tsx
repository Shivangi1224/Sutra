import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, Cpu, Search, Sparkles } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { sutraApi } from "../lib/api";
import { LspVarianceChart } from "../components/AnalyticsCharts";
import { enrichLsp } from "../lib/enrich";
import type { LSPProfile } from "../types/sutra";

export function DirectoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";

  const {
    lsps,
    activeShipment,
    selectedPartnerIds,
    togglePartnerSelection,
    clearPartnerSelection,
    setRequestQuotesOpen,
    pushToast,
  } = useWorkspace();

  const [query, setQuery] = useState(
    initialQ || "A reliable customs agent for fresh mangoes out of JNPT, with no surprise charges"
  );
  const [serviceFilter, setServiceFilter] = useState<string>(
    initialQ ? "all" : "customs_broker"
  );
  const [cargoFilter, setCargoFilter] = useState<string>(initialQ ? "all" : "08");
  const [portFilter, setPortFilter] = useState<string>(initialQ ? "all" : "INNSA");
  const [maxVariance, setMaxVariance] = useState<number>(initialQ ? 10 : 2);
  const [certFilter, setCertFilter] = useState<string>(initialQ ? "all" : "APEDA");
  const [sortBy, setSortBy] = useState<"best" | "variance" | "detention">("best");
  const [nlpResult, setNlpResult] = useState<{
    live: boolean;
    lane: string;
    mode: string;
    model: string;
    understoodChips: string[];
    matches: Array<{
      lsp: (typeof lsps)[0];
      match_score: number;
      deterministic_reasons?: string[];
      ai_tradeoff_summary?: string | null;
    }>;
    disqualified: Array<{ lsp_id: string; company_name: string; reasons: string[] }>;
  } | null>(null);
  const [searching, setSearching] = useState(false);
  const [nlpResults, setNlpResults] = useState<LSPProfile[] | null>(null);
  const [understoodChips, setUnderstoodChips] = useState<string[]>(
    initialQ
      ? [`Search: ${initialQ}`]
      : ["Customs agent", "HS 08 · fresh fruit · APEDA", "INNSA", "Variance ≤ 2%"]
  );

  const clearFilters = () => {
    setServiceFilter("all");
    setCargoFilter("all");
    setPortFilter("all");
    setMaxVariance(10);
    setCertFilter("all");
    setNlpResult(null);
    setNlpResults(null);
    setUnderstoodChips([]);
    if (searchParams.has("q")) {
      setSearchParams({});
    }
  };

  const runSearch = useCallback(
    async (text: string, silent = false) => {
      const trimmed = text.trim();
      if (!trimmed) {
        clearFilters();
        return;
      }
      setSearching(true);
      try {
        const res = await sutraApi.matchPartnersNlp(
          trimmed,
          activeShipment?.shipment_id ?? "SHP-1001"
        );
        const uf = (res.data.understood_filters ?? {}) as {
          service_category?: string | null;
          hs_prefix?: string | null;
          origin?: string | null;
          max_variance_pct?: number | null;
          cert?: string | null;
        };

        setServiceFilter(uf.service_category ?? "all");
        setCargoFilter(uf.hs_prefix ? String(uf.hs_prefix).slice(0, 2) : "all");
        setPortFilter(uf.origin ?? "all");
        setMaxVariance(uf.max_variance_pct !== null && uf.max_variance_pct !== undefined ? uf.max_variance_pct : 10);
        setCertFilter(uf.cert ?? "all");

        const ranked = (res.data.matches ?? []).map((m, idx) =>
          enrichLsp(
            {
              ...m.lsp,
              highlights:
                m.deterministic_reasons && m.deterministic_reasons.length > 0
                  ? m.deterministic_reasons.slice(0, 2)
                  : m.lsp.highlights,
            },
            idx
          )
        );
        const chips =
          res.data.understood_chips && res.data.understood_chips.length > 0
            ? res.data.understood_chips
            : [`Keyword: ${trimmed}`];
        const parsed = (res.data.parsed_rfq ?? {}) as Record<string, unknown>;
        const origin = String(parsed.origin_locode ?? uf.origin ?? "INNSA");
        const dest = String(parsed.destination_locode ?? "AEJEA");
        const hsLabel = res.data.effective_hs ? ` · HS ${res.data.effective_hs}` : "";
        setNlpResults(ranked);
        setUnderstoodChips(chips);
        setNlpResult({
          live: res.live,
          lane: `${origin} → ${dest}${hsLabel}`,
          mode: res.data.telemetry?.execution_mode ?? "deterministic",
          model: res.data.telemetry?.model_name ?? "none",
          understoodChips: chips,
          matches: (res.data.matches ?? []).map((m, idx) => ({
            ...m,
            lsp: enrichLsp(m.lsp, idx),
          })),
          disqualified: res.data.disqualified ?? [],
        });

        if (!silent) {
          pushToast({
            tone: "lens",
            title: `Found ${ranked.length} matching partner${ranked.length === 1 ? "" : "s"}`,
            detail: res.live
              ? "Ranked live from SQLite DB via Capability Graph & NLP."
              : "Filtered locally from verified partners.",
          });
        }
      } finally {
        setSearching(false);
      }
    },
    [activeShipment?.shipment_id, pushToast]
  );

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam && qParam.trim()) {
      setQuery(qParam);
      void runSearch(qParam, true);
    }
  }, [searchParams, runSearch]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(query, false);
  };

  const baseList = nlpResults ?? lsps;

  const qualifying = useMemo(() => {
    const list = baseList.filter((p) => {
      if (p.ruled_out_reason) return false;
      if (serviceFilter !== "all" && p.service_category !== serviceFilter) return false;
      if (portFilter !== "all" && !p.supported_locodes.includes(portFilter)) return false;
      if (p.quote_variance_pct > maxVariance) return false;
      if (certFilter !== "all" && !p.certifications.some((c) => c.toLowerCase().includes(certFilter.toLowerCase()))) {
        return false;
      }
      if (cargoFilter !== "all") {
        const hasHs = Object.keys(p.hs_track_records).some((k) =>
          k.startsWith(cargoFilter)
        );
        if (!hasHs) return false;
      }
      return true;
    });

    if (nlpResults && sortBy === "best") {
      return list;
    }

    return [...list].sort((a, b) => {
      if (sortBy === "variance") return a.quote_variance_pct - b.quote_variance_pct;
      if (sortBy === "detention") return b.free_detention_days - a.free_detention_days;
      return b.avg_sla_score - a.avg_sla_score;
    });
  }, [baseList, nlpResults, serviceFilter, portFilter, maxVariance, certFilter, cargoFilter, sortBy]);

  const selectedPartners = lsps.filter((l) => selectedPartnerIds.includes(l.lsp_id));

  return (
    <div className="mx-auto max-w-[1160px] space-y-5 pb-20">
      <div>
        <h1 className="font-display text-4xl leading-none text-ink tracking-tight">
          Partner directory
        </h1>
        <p className="mt-1.5 text-xs text-muted-light">
          Specialists with proven track records on your cargo and your lane.
        </p>
      </div>

      {/* NLP search bar */}
      <form
        onSubmit={(e) => void handleSearch(e)}
        className="card-elevated rounded-2xl bg-white p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="flex items-center gap-2.5 px-3 py-1.5 flex-1">
          <Sparkles className="h-4 w-4 text-zari shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by partner name, port (INNSA, Mundra), HS code, cargo, or certification..."
            className="w-full text-sm text-ink focus:outline-none"
            aria-label="Natural language partner search"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="sutra-press inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-ink-elevated disabled:opacity-60"
        >
          <Search className="h-3.5 w-3.5" />
          {searching ? "Searching..." : "Search"}
        </button>
      </form>

      {/* Understood chips (dynamically updated from NLP response) */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-light mr-1">What Sutra understood</span>
        {(understoodChips.length > 0 ? understoodChips : ["All verified partners"]).map((chip) => (
          <span
            key={chip}
            className="rounded-full bg-white px-3 py-1 font-medium text-ink shadow-sm"
          >
            {chip}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-lens/12 px-3 py-1 font-semibold text-lens">
          <Cpu className="h-3.5 w-3.5" />
          {searching
            ? "Matching…"
            : nlpResult
              ? `${nlpResult.mode} (${nlpResult.model})`
              : "Rules decide who qualifies"}
        </span>
      </div>

      {/* Live NLP Match / Disqualification Results */}
      {nlpResult ? (
        nlpResult.matches.length > 0 ? (
          <div className="card-elevated rounded-2xl bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-light">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                <span>Smart Match Results ({nlpResult.matches.length} scored)</span>
                <span className="rounded-full bg-lens/10 px-2.5 py-0.5 font-mono text-[11px] text-lens">
                  {nlpResult.lane} · {nlpResult.mode} ({nlpResult.model})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setNlpResult(null)}
                className="text-xs text-muted-light hover:text-ink"
              >
                Clear
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              {nlpResult.matches.slice(0, 3).map((m) => (
                <div
                  key={m.lsp.lsp_id}
                  className="rounded-xl bg-ivory-surface p-3.5 text-xs shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{m.lsp.company_name}</span>
                    <span className="shrink-0 whitespace-nowrap font-mono font-bold text-[#0F766E] tabular-nums">
                      {m.match_score.toFixed(1)} pts
                    </span>
                  </div>
                  {m.deterministic_reasons?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.deterministic_reasons.slice(0, 3).map((r) => (
                        <span
                          key={r}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] text-muted-light shadow-xs"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {m.ai_tradeoff_summary ? (
                    <p className="mt-2 text-[11px] font-medium text-ember">{m.ai_tradeoff_summary}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="rounded-2xl border border-[#FFC6BE] bg-[#FFF0EE] p-4 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#C94435]">
                0 verified partners match ({nlpResult.lane}) — {nlpResult.disqualified.length} disqualified
              </span>
              <button
                type="button"
                onClick={() => setNlpResult(null)}
                className="text-muted-light hover:text-ink"
              >
                Dismiss
              </button>
            </div>
            {nlpResult.disqualified[0]?.reasons?.[0] ? (
              <p className="mt-1 text-ink">
                Reason: {nlpResult.disqualified[0].reasons[0]}
              </p>
            ) : null}
          </div>
        )
      ) : null}

      {lsps.length > 0 ? <LspVarianceChart lsps={lsps} /> : null}

      {/* Filters + Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Filters rail (shadow-based, no solid border) */}
        <aside className="card-elevated lg:col-span-3 rounded-2xl bg-white p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-border-light">
            <span className="font-bold text-ink">Filters</span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[11px] font-semibold text-zari hover:underline"
            >
              Clear
            </button>
          </div>

          <div>
            <p className="font-semibold text-ink mb-2">Service</p>
            <div className="space-y-1.5">
              {[
                { id: "customs_broker", label: "Customs agent" },
                { id: "transporter", label: "Transporter" },
                { id: "freight_forwarder", label: "Freight forwarder" },
                { id: "shipping_line", label: "Shipping line" },
                { id: "warehouse", label: "Warehouse or CFS" },
              ].map((s) => (
                <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceFilter === s.id}
                    onChange={() => {
                      setNlpResults(null);
                      setServiceFilter(serviceFilter === s.id ? "all" : s.id);
                    }}
                    className="accent-ink rounded"
                  />
                  <span className="text-ink">{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="font-semibold text-ink mb-2">Cargo type</p>
            <div className="space-y-1.5">
              {[
                { id: "08", label: "HS 08 · fresh fruit", tag: "APEDA" },
                { id: "29", label: "HS 29, 38 · chemicals", tag: "IMDG" },
                { id: "30", label: "HS 30 · pharma", tag: "GDP" },
                { id: "61", label: "HS 61 · apparel", tag: "" },
              ].map((c) => (
                <label
                  key={c.id}
                  className="flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={cargoFilter === c.id}
                      onChange={() => {
                        setNlpResults(null);
                        setCargoFilter(cargoFilter === c.id ? "all" : c.id);
                      }}
                      className="accent-ink rounded"
                    />
                    <span className="text-ink">{c.label}</span>
                  </span>
                  {c.tag && (
                    <span className="font-mono text-[10px] text-muted-light">
                      {c.tag}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="font-semibold text-ink mb-2">Port</p>
            <div className="space-y-1.5">
              {[
                { id: "INNSA", label: "Nhava Sheva" },
                { id: "INMUN", label: "Mundra" },
                { id: "INMAA", label: "Chennai" },
              ].map((p) => (
                <label
                  key={p.id}
                  className="flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={portFilter === p.id}
                      onChange={() => {
                        setNlpResults(null);
                        setPortFilter(portFilter === p.id ? "all" : p.id);
                      }}
                      className="accent-ink rounded"
                    />
                    <span className="text-ink">{p.label}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted-light">{p.id}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="font-semibold text-ink">Surprise charges up to</p>
              <span className="font-mono font-bold text-ink">{maxVariance}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={maxVariance}
              onChange={(e) => {
                setNlpResults(null);
                setMaxVariance(Number(e.target.value));
              }}
              className="w-full accent-ink"
            />
            <div className="flex justify-between font-mono text-[10px] text-muted-light">
              <span>0%</span>
              <span>5%</span>
              <span>10%</span>
            </div>
          </div>

          <div>
            <p className="font-semibold text-ink mb-2">Certifications</p>
            <div className="space-y-1.5">
              {["APEDA", "AEO", "GDP Pharma", "IMDG", "FIATA"].map((cert) => (
                <label key={cert} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={certFilter === cert}
                    onChange={() => {
                      setNlpResults(null);
                      setCertFilter(certFilter === cert ? "all" : cert);
                    }}
                    className="accent-ink rounded"
                  />
                  <span className="text-ink">{cert}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-ink font-semibold">
              {qualifying.length} partner{qualifying.length === 1 ? "" : "s"} qualify{" "}
              <span className="font-normal text-muted-light">
                · {Math.max(0, lsps.length - qualifying.length)} others ruled out by your filters
              </span>
            </p>
            <div className="flex items-center gap-2">
              <span className="text-muted-light">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "best" | "variance" | "detention")
                }
                className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-xs"
              >
                <option value="best">Best match</option>
                <option value="variance">Lowest variance</option>
                <option value="detention">Most free detention</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {qualifying.map((partner) => {
              const selected = selectedPartnerIds.includes(partner.lsp_id);
              return (
                <div
                  key={partner.lsp_id}
                  onClick={() => togglePartnerSelection(partner.lsp_id)}
                  className={`card-elevated cursor-pointer rounded-2xl bg-white p-5 transition-all duration-200 ${
                    selected
                      ? "ring-2 ring-ink"
                      : "hover:-translate-y-0.5"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold"
                        style={{
                          backgroundColor: partner.avatar_color,
                          color: partner.initials === "GC" ? "#F7F2E8" : "#070B16",
                        }}
                      >
                        {partner.initials}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-ink">
                          {partner.company_name}
                        </h3>
                        <p className="text-[11px] text-muted-light">
                          {partner.location_label}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border ${
                        selected
                          ? "border-ink bg-ink text-ivory"
                          : "border-border-light bg-white"
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-1.5">
                    {partner.highlights.map((h) => (
                      <div
                        key={h}
                        className="rounded-lg bg-[#FDF6E7] px-2.5 py-1.5 text-[11px] font-medium text-ink"
                      >
                        ✦ {h}
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-border-light">
                    <div>
                      <p className="text-[10px] text-muted-light">On time</p>
                      <p className="font-mono text-base font-bold text-ink">
                        {Math.round(partner.on_time_rate * 100)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-light">Quote vs invoice</p>
                      <p className="font-mono text-base font-bold text-[#0B8A75]">
                        +{partner.quote_variance_pct}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-light">Free detention</p>
                      <p className="font-mono text-base font-bold text-ink">
                        {partner.free_detention_days} days
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {partner.certifications.map((c) => (
                      <span
                        key={c}
                        className="rounded-md bg-verified/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#0B6D5E]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Selected Bar */}
      <div className="rounded-2xl bg-midnight px-5 py-3.5 text-ivory flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold">
            {selectedPartnerIds.length} partner{selectedPartnerIds.length === 1 ? "" : "s"} selected.
          </span>
          <div className="flex -space-x-1.5">
            {selectedPartners.map((p) => (
              <span
                key={p.lsp_id}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-midnight text-[10px] font-bold"
                style={{
                  backgroundColor: p.avatar_color,
                  color: p.initials === "GC" ? "#F7F2E8" : "#070B16",
                }}
              >
                {p.initials}
              </span>
            ))}
          </div>
          <span className="text-muted-dark">Pick up to 5 to compare.</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={clearPartnerSelection}
            className="sutra-press rounded-xl border border-ivory/20 px-3.5 py-2 text-xs font-semibold text-ivory/85 hover:text-ivory"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setRequestQuotesOpen(true)}
            disabled={selectedPartnerIds.length === 0}
            className="sutra-press rounded-xl bg-zari px-4 py-2 text-xs font-bold text-ink disabled:opacity-50"
          >
            Request quotes from {selectedPartnerIds.length}
          </button>
          <button
            type="button"
            onClick={() => navigate("/app/quotes")}
            className="sutra-press rounded-xl bg-white px-4 py-2 text-xs font-bold text-ink"
          >
            Compare
          </button>
        </div>
      </div>

      <p className="text-[11px] text-muted-light">Sample data for design purposes.</p>
    </div>
  );
}
