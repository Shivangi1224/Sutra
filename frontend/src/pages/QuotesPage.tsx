import { useState } from "react";
import { AlertTriangle, Check, Lock, Plus, Send, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useWorkspace } from "../context/WorkspaceContext";
import { formatMoneyFromInr } from "../lib/fx";
import type { Currency } from "../types/sutra";

export function QuotesPage() {
  const {
    activeShipment,
    quotes,
    currency,
    fxRates,
    setCurrency,
    quoteLocked,
    lockedQuote,
    rateDriftAlert,
    driftDismissed,
    driftResolution,
    awardAndLockQuote,
    simulateRateDrift,
    keepLockedPrice,
    routeDriftToBuyer,
    approveDriftAddendum,
    setRequestQuotesOpen,
    pushToast,
  } = useWorkspace();

  const [reviewOpen, setReviewOpen] = useState(false);
  const incoterm = activeShipment?.incoterm ?? "FOB";
  const isBuyerDestinationLiability = ["EXW", "FCA", "FAS", "FOB"].includes(incoterm);

  const currencies: Array<{ id: Currency; label: string }> = [
    { id: "INR", label: "₹ INR" },
    { id: "USD", label: "$ USD" },
    { id: "EUR", label: "€ EUR" },
    { id: "AED", label: "AED" },
  ];

  const m = (inr: number) => formatMoneyFromInr(inr, currency, fxRates);

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-muted-light">Quotes · SHP-1001</p>
          <h1 className="mt-1 font-display text-4xl leading-none text-ink tracking-tight">
            Compare quotes side by side
          </h1>
          <p className="mt-1.5 text-xs text-muted-light">
            Every quote converted to one currency, with the hidden charges lined up.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border-light bg-white p-1">
              {currencies.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void setCurrency(c.id)}
                  className={`sutra-press rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    currency === c.id
                      ? "bg-ink text-ivory"
                      : "text-ink hover:bg-ivory"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRequestQuotesOpen(true)}
              className="sutra-press inline-flex items-center gap-1.5 rounded-xl border border-border-light bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-ivory"
            >
              <Plus className="h-3.5 w-3.5" />
              Request quotes
            </button>
          </div>
          <p className="font-mono text-[10.5px] text-muted-light">
            Live rates (sample): $1 = ₹88.60 · €1 = ₹96.40 · AED 1 = ₹24.15
          </p>
        </div>
      </div>

      {/* Comparison Table Card */}
      <div className="rounded-2xl border border-border-light bg-white overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-light">
              <th className="w-[260px] p-5 align-bottom text-xs font-semibold text-muted-light" />
              {quotes.map((q) => {
                const isLockedThis =
                  quoteLocked && lockedQuote?.quote_id === q.quote_id;
                return (
                  <th
                    key={q.quote_id}
                    className={`p-5 text-center align-top ${
                      q.is_lowest_expected ? "bg-[#FFFDF7]" : ""
                    }`}
                  >
                    <div className="min-h-[24px] mb-1">
                      {q.is_lowest_expected && (
                        <span className="inline-block rounded-full bg-verified/18 px-3 py-0.5 text-[10.5px] font-bold text-[#0B6D5E]">
                          Lowest expected cost
                        </span>
                      )}
                    </div>
                    <div
                      className={`mx-auto rounded-2xl border p-3.5 max-w-[220px] ${
                        q.is_lowest_expected
                          ? "border-zari bg-white shadow-xs"
                          : "border-border-light bg-ivory-surface"
                      }`}
                    >
                      <span
                        className="mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                        style={{
                          backgroundColor: q.avatar_color,
                          color: q.initials === "AL" ? "#F7F2E8" : "#070B16",
                        }}
                      >
                        {q.initials}
                      </span>
                      <p className="mt-2 text-xs font-bold text-ink">{q.lsp_name}</p>
                      <p className="text-[10.5px] font-normal text-muted-light">
                        {q.location_label}
                      </p>
                      {isLockedThis && (
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-zari">
                          <Lock className="h-2.5 w-2.5" />
                          Awarded & locked
                        </p>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="text-xs">
            {/* Section 1 */}
            <tr className="bg-ivory-surface border-b border-border-light">
              <td colSpan={4} className="px-5 py-2 text-[11px] font-semibold text-muted-light">
                What the quote says
              </td>
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Ocean freight</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink tabular-nums">
                  {m(q.ocean_freight_inr)}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Origin handling (THC)</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink tabular-nums">
                  {m(q.origin_thc_inr)}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Bill of lading fee</td>
              {quotes.map((q, idx) => (
                <td
                  key={q.quote_id}
                  className={`px-5 py-3 text-center font-mono font-semibold text-ink tabular-nums ${
                    idx === 1 ? "bg-[#FFF6E3]" : ""
                  }`}
                >
                  {m(q.bl_fee_inr)}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3">
                <p className="text-muted-light">Destination handling (THC)</p>
                <p className="font-mono text-[10px] text-muted-light">
                  Mumbai: AED 412 at ₹24.15
                </p>
              </td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink tabular-nums">
                  {m(q.destination_thc_inr)}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Documentation</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink tabular-nums">
                  {m(q.documentation_inr)}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light">
              <td className="px-5 py-3.5 font-bold text-ink">All-in on paper</td>
              {quotes.map((q, idx) => (
                <td
                  key={q.quote_id}
                  className={`px-5 py-3.5 text-center font-mono font-bold text-ink tabular-nums ${
                    idx === 2 ? "bg-[#FFF6E3]" : ""
                  }`}
                >
                  {m(q.total_inr)}
                </td>
              ))}
            </tr>

            {/* Section 2 */}
            <tr className="bg-ivory-surface border-b border-border-light">
              <td colSpan={4} className="px-5 py-2 text-[11px] font-semibold text-muted-light">
                What you usually end up paying
              </td>
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3">
                <p className="text-muted-light">Final invoice vs quote</p>
                <p className="text-[10px] text-muted-light">
                  Average over their last 20 jobs
                </p>
              </td>
              {quotes.map((q) => (
                <td
                  key={q.quote_id}
                  className={`px-5 py-3 text-center font-mono font-semibold tabular-nums ${
                    q.quote_variance_pct > 5 ? "text-conflict" : "text-[#0B8A75]"
                  }`}
                >
                  +{q.quote_variance_pct}%
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light">
              <td className="px-5 py-3.5 font-bold text-ink">Expected final invoice</td>
              {quotes.map((q) => (
                <td
                  key={q.quote_id}
                  className={`px-5 py-3.5 text-center font-mono text-sm font-bold text-ink tabular-nums ${
                    q.is_lowest_expected ? "bg-[#FFF6E3]" : ""
                  }`}
                >
                  {m(q.expected_final_inr)}
                </td>
              ))}
            </tr>

            {/* Section 3 */}
            <tr className="bg-ivory-surface border-b border-border-light">
              <td colSpan={4} className="px-5 py-2 text-[11px] font-semibold text-muted-light">
                Terms and track record
              </td>
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Free detention</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-semibold text-ink">
                  {q.free_detention_days} days
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">Transit time</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-semibold text-ink">
                  {q.transit_days} days
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light/60">
              <td className="px-5 py-3 text-muted-light">
                Clearances on HS 61, INNSA to AEJEA
              </td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink">
                  {q.hs_clearances}
                </td>
              ))}
            </tr>

            <tr className="border-b border-border-light">
              <td className="px-5 py-3 text-muted-light">On time</td>
              {quotes.map((q) => (
                <td key={q.quote_id} className="px-5 py-3 text-center font-mono font-semibold text-ink">
                  {q.on_time_pct}%
                </td>
              ))}
            </tr>

            {/* Action buttons */}
            <tr>
              <td className="p-4" />
              {quotes.map((q, idx) => {
                const isLockedThis =
                  quoteLocked && lockedQuote?.quote_id === q.quote_id;
                return (
                  <td key={q.quote_id} className="p-4 text-center">
                    {idx === 0 ? (
                      <div className="flex flex-col items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void awardAndLockQuote(q)}
                          className="sutra-press w-full max-w-[200px] rounded-xl bg-zari px-4 py-2.5 text-xs font-bold text-ink hover:bg-[#f9c75d]"
                        >
                          {isLockedThis ? "Award and lock quote ✓" : "Award and lock quote"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void simulateRateDrift()}
                          className="text-[11px] font-medium text-muted-light hover:text-ink underline"
                        >
                          Test +₹2,400 post-award change
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void awardAndLockQuote(q)}
                        className="sutra-press w-full max-w-[200px] rounded-xl border border-border-light bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:bg-ivory"
                      >
                        {isLockedThis ? "Locked ✓" : "Award this quote"}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bottom: Quote lock note + Rate-drift alarm */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        <div className="md:col-span-6 rounded-2xl bg-midnight px-6 py-5 text-ivory flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-ivory">
              <Lock className="h-4 w-4 text-zari" />
              After you award, the price is locked
            </div>
            <p className="mt-2 text-xs text-muted-dark leading-relaxed">
              If the forwarder asks for more later, Sutra blocks the change and shows
              you a rate-drift alarm. Nothing moves until you approve it.
            </p>
          </div>
          {lockedQuote && (
            <p className="mt-3 font-mono text-[11px] text-verified">
              Bound total: {m(lockedQuote.locked_total_inr)} · {lockedQuote.lsp_name}
            </p>
          )}
        </div>

        <motion.div
          layout
          className="md:col-span-6 rounded-2xl border border-conflict/35 bg-[#FFF5F3] px-6 py-5 flex flex-col justify-between"
        >
          {driftDismissed ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-ink">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#0B8A75]" />
                <div>
                  <p className="font-bold">Locked quote of {m(lockedQuote?.locked_total_inr ?? 38250)} enforced</p>
                  <p className="text-muted-light">
                    {driftResolution ?? "The +₹2,400 destination handling request remains blocked."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void simulateRateDrift()}
                className="sutra-press shrink-0 rounded-xl border border-border-light bg-white px-3 py-1.5 text-xs font-semibold text-ink"
              >
                Trigger alarm
              </button>
            </div>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#B93829]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Rate-drift alarm · blocked (409)
                  </div>
                  <span className="rounded-full border border-lens/30 bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#3730A3]">
                    {isBuyerDestinationLiability
                      ? `Incoterm ${incoterm}: Dest. Congestion = Buyer Liability`
                      : `Incoterm ${incoterm}: Requires Proof Addendum`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#6B2D26] leading-relaxed">
                  {rateDriftAlert?.message ??
                    "Mumbai Freight asked for +₹2,400 on destination handling. Your locked quote of ₹38,250 stands."}
                </p>
                {reviewOpen && (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-conflict/25 bg-white p-3 text-[11px] text-ink">
                    <div>
                      <p className="font-semibold">
                        Attempted change: {m(lockedQuote?.locked_total_inr ?? 38250)} →{" "}
                        {m((lockedQuote?.locked_total_inr ?? 38250) + (rateDriftAlert?.delta_inr ?? 2400))}{" "}
                        (+{rateDriftAlert?.drift_pct ?? 6.27}% · HTTP 409 Blocked)
                      </p>
                      <p className="mt-0.5 text-muted-light">
                        Reason given: &ldquo;Jebel Ali peak season THC surcharge&rdquo; ·{" "}
                        {isBuyerDestinationLiability
                          ? `Under ${incoterm}, exporter risk ended at ${activeShipment.origin_locode}; destination port fees belong to the Importer.`
                          : `Under ${incoterm}, verify port authority notice before approving addendum.`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={routeDriftToBuyer}
                        className="sutra-press inline-flex items-center gap-1.5 rounded-lg bg-[#3730A3] px-3 py-1.5 text-[11px] font-semibold text-white"
                      >
                        <Send className="h-3 w-3" />
                        Route +₹2,400 to Buyer (/c/demo)
                      </button>
                      <button
                        type="button"
                        onClick={approveDriftAddendum}
                        className="sutra-press inline-flex items-center gap-1.5 rounded-lg border border-border-light bg-ivory px-3 py-1.5 text-[11px] font-semibold text-ink"
                      >
                        <Check className="h-3 w-3 text-[#0B8A75]" />
                        Approve Addendum (+₹2,400)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={keepLockedPrice}
                  className="sutra-press inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-ivory"
                >
                  <Check className="h-3.5 w-3.5 text-verified" />
                  Keep locked price
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReviewOpen((v) => !v);
                    pushToast({
                      tone: "conflict",
                      title: "Rate-drift log inspected",
                      detail: "Sutra blocked +₹2,400 automatically via Quote Lock.",
                    });
                  }}
                  className="sutra-press rounded-xl border border-border-light bg-white px-4 py-2 text-xs font-semibold text-ink"
                >
                  {reviewOpen ? "Hide resolution options" : "Review request"}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>

      <p className="text-[11px] text-muted-light">Sample data for design purposes.</p>
    </div>
  );
}
