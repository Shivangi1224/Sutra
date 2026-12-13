import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Eye,
  FileText,
  Lock,
  Plus,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

export function DocumentsPage() {
  const {
    documents,
    preCustomsRows,
    transportExtract,
    sightDocument,
    revokeTransportExtract,
    restoreTransportExtract,
    fixShippingBillTotal,
    pushToast,
  } = useWorkspace();

  const [selectedDocId, setSelectedDocId] = useState("DOC-1001-TE");
  const selectedDoc = documents.find((d) => d.doc_id === selectedDocId) ?? documents[0];

  const failedChecks = preCustomsRows.filter((r) => r.status === "mismatch").length;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <div>
        <p className="font-mono text-xs text-muted-light">Shipments / SHP-1001</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-ink tracking-tight">
          Documents
        </h1>
        <p className="mt-1.5 text-xs text-muted-light">
          One version of each document, and a clear record of who has seen it.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Documents list + Version history */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-border-light bg-white p-4">
            <div className="flex items-center justify-between pb-3 border-b border-border-light">
              <h2 className="text-sm font-bold text-ink">Documents</h2>
              <button
                type="button"
                onClick={() =>
                  pushToast({
                    tone: "verified",
                    title: "Invoice v3 verified",
                    detail: "All uploaded documents are linked to SHP-1001.",
                  })
                }
                className="sutra-press inline-flex items-center gap-1 rounded-lg border border-border-light px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-ivory"
              >
                <Plus className="h-3 w-3" />
                Upload
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {documents.map((doc) => {
                const active = selectedDocId === doc.doc_id;
                return (
                  <button
                    key={doc.doc_id}
                    type="button"
                    onClick={() => setSelectedDocId(doc.doc_id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? "border-2 border-ink bg-white"
                        : "border-border-light bg-ivory-surface hover:border-ink/30"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-muted-light shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink truncate">
                          {doc.title}
                        </p>
                        <p className="text-[10.5px] text-muted-light truncate">
                          {doc.subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        doc.sight_status === "sighted"
                          ? "bg-verified/15 text-[#0B6D5E]"
                          : doc.sight_status === "shared"
                          ? "bg-zari/20 text-[#9B6B08]"
                          : "bg-ivory text-ink border border-border-light"
                      }`}
                    >
                      {doc.sight_status === "private" && <Lock className="h-2.5 w-2.5" />}
                      {doc.sight_status === "shared" && <Send className="h-2.5 w-2.5" />}
                      {doc.sight_status === "sighted" && <Eye className="h-2.5 w-2.5" />}
                      {doc.badge_label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-border-light bg-white p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-ink">
              Version history
            </h3>
            <ul className="mt-3 space-y-2 text-[11px]">
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink">
                  <strong>Invoice v3</strong> · you fixed the buyer name
                </span>
                <span className="font-mono text-muted-light">08:10</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink">
                  <strong>Invoice v2</strong> · you changed carton count
                </span>
                <span className="font-mono text-muted-light">Sat</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink">
                  <strong>Invoice v1</strong> · uploaded
                </span>
                <span className="font-mono text-muted-light">Fri</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Center: Dynamic Document Preview (4 distinct docs based on selectedDocId) */}
        <div className="lg:col-span-5 rounded-2xl border border-border-light bg-white p-5 shadow-xs">
          {selectedDocId === "DOC-1001-INV" ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-border-light">
                <div>
                  <p className="text-xs text-muted-light">Commercial invoice · v3</p>
                  <h2 className="font-mono text-2xl font-bold text-ink">INV-2026-1001</h2>
                  <p className="mt-0.5 text-[11px] text-muted-light">
                    Exporter: ABC Textiles, Pune → Buyer: Al Noor Garments, Dubai
                  </p>
                </div>
                <span className="rounded-full bg-zari/20 px-3 py-1 text-xs font-semibold text-[#9B6B08]">
                  Commercial · Restricted
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Incoterm &amp; Lane</p>
                  <p className="mt-0.5 font-semibold text-ink">FOB · INNSA → AEJEA</p>
                </div>
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Invoice Total</p>
                  <p className="mt-0.5 font-mono font-bold text-ink">USD 4,850.00</p>
                </div>
              </div>
              <div className="rounded-xl border border-border-light p-3 text-xs">
                <p className="font-semibold text-ink">Line Item</p>
                <p className="mt-1 text-muted-light">
                  1,000 pcs · 100% Cotton Knitted T-Shirts (<span className="font-mono">HS 61091000</span>)
                </p>
                <p className="mt-1 font-mono text-ink">1,000 × $4.85 = $4,850.00 (20 cartons)</p>
              </div>
              <p className="text-[11px] text-muted-light">
                RBAC Note: Commercial pricing is visible to Exporter, CHA &amp; Forwarder, and hidden from Transporter/Warehouse.
              </p>
            </div>
          ) : selectedDocId === "DOC-1001-PKL" ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-border-light">
                <div>
                  <p className="text-xs text-muted-light">Packing list · v2</p>
                  <h2 className="font-mono text-2xl font-bold text-ink">PKL-2026-1001</h2>
                  <p className="mt-0.5 text-[11px] text-muted-light">
                    Marks &amp; Numbers: AT-DXB-01 to AT-DXB-20
                  </p>
                </div>
                <span className="rounded-full bg-verified/15 px-3 py-1 text-xs font-semibold text-[#0B6D5E]">
                  Verified Match
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Total Cartons</p>
                  <p className="mt-0.5 font-mono font-bold text-ink">20 ctns</p>
                </div>
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Net Weight</p>
                  <p className="mt-0.5 font-mono font-bold text-ink">235.0 kg</p>
                </div>
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Gross Weight</p>
                  <p className="mt-0.5 font-mono font-bold text-ink">250.0 kg</p>
                </div>
              </div>
              <div className="rounded-xl border border-border-light p-3 text-xs space-y-1">
                <p className="font-semibold text-ink">Carton Breakdown</p>
                <p className="text-muted-light">20 × Master Corrugated Cartons (50 pcs/ctn · 12.5 kg gross/ctn)</p>
                <p className="font-mono text-[11px] text-[#0B6D5E]">✓ Gross ≥ Net invariant passed ($0.000)</p>
              </div>
            </div>
          ) : selectedDocId === "DOC-1001-SB" ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-border-light">
                <div>
                  <p className="text-xs text-muted-light">Shipping bill draft · v1</p>
                  <h2 className="font-mono text-2xl font-bold text-ink">SB-INNSA-88412</h2>
                  <p className="mt-0.5 text-[11px] text-muted-light">
                    CHA: Global Customs Assist (Meera) · Port: INNSA (Nhava Sheva)
                  </p>
                </div>
                <span className="rounded-full bg-lens/15 px-3 py-1 text-xs font-semibold text-lens">
                  ICEGATE Draft
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">HS Code &amp; Scheme</p>
                  <p className="mt-0.5 font-mono font-semibold text-ink">61091000 · RoSCTL</p>
                </div>
                <div className="rounded-xl bg-ivory-surface p-3">
                  <p className="text-[11px] text-muted-light">Declared FOB Value</p>
                  <p className="mt-0.5 font-mono font-bold text-ink">
                    {failedChecks > 0 ? "USD 4,580 (Mismatch)" : "USD 4,850 (Matched)"}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-border-light p-3 text-xs">
                <p className="font-semibold text-ink">Customs Gate Status</p>
                <p className="mt-1 text-muted-light">
                  {selectedDoc?.title ?? "Shipping bill draft"} · Sighted by Meera. Ready for LEO once Pre-Customs Guard has 0 mismatches.
                </p>
              </div>
            </div>
          ) : (
            <>
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-border-light">
            <div>
              <p className="text-xs text-muted-light">Transport extract</p>
              <h2 className="font-mono text-2xl font-bold text-ink">
                {transportExtract.shipment_id}
              </h2>
              <p className="mt-0.5 text-[11px] text-muted-light">
                {transportExtract.minted_note}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-3 py-1 text-xs font-semibold text-[#0B6D5E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Price-free
            </span>
          </div>

          {transportExtract.revoked ? (
            <div className="my-8 rounded-2xl border border-conflict/35 bg-[#FFF4F2] p-5 text-center space-y-3">
              <Lock className="mx-auto h-7 w-7 text-[#C94435]" />
              <h3 className="text-sm font-bold text-[#B93829]">
                Access revoked (403)
              </h3>
              <p className="text-xs text-[#6B2D26]">
                Western Road Cargo’s magic link has been revoked. Next view of this
                Transport Extract is blocked immediately.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={restoreTransportExtract}
                  className="sutra-press rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-ivory"
                >
                  Re-issue magic link
                </button>
                <Link
                  to="/g/demo"
                  className="sutra-press rounded-xl border border-border-light bg-white px-4 py-2 text-xs font-semibold text-ink"
                >
                  Test /g/demo
                </Link>
              </div>
            </div>
          ) : (
            <>
              <dl className="mt-4 divide-y divide-border-light/70 text-xs">
                {[
                  ["Pickup from", transportExtract.pickup_address],
                  ["Deliver to", transportExtract.delivery_address],
                  ["Cartons", String(transportExtract.total_packages)],
                  ["Gross weight", `${transportExtract.gross_weight_kg} kg`],
                  ["Contents", transportExtract.contents],
                  ["Handling", transportExtract.handling_notes],
                ].map(([label, val]) => (
                  <div key={label} className="py-2.5 grid grid-cols-12 gap-2">
                    <dt className="col-span-5 text-muted-light">{label}</dt>
                    <dd className="col-span-7 font-semibold text-ink">{val}</dd>
                  </div>
                ))}

                {[
                  "Invoice value",
                  "Buyer name and contact",
                  "Unit prices",
                ].map((redactedLabel) => (
                  <div
                    key={redactedLabel}
                    className="py-2.5 grid grid-cols-12 gap-2 items-center"
                  >
                    <dt className="col-span-5 text-muted-light">{redactedLabel}</dt>
                    <dd className="col-span-7 flex items-center justify-between gap-2">
                      <span className="h-3 w-24 rounded-full bg-redacted-stripe border border-border-light" />
                      <span className="inline-flex items-center gap-1 rounded-md border border-border-light bg-ivory-surface px-2 py-0.5 text-[10.5px] font-medium text-muted-light">
                        <Lock className="h-2.5 w-2.5" />
                        Removed
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 rounded-xl bg-[#F4F6FA] px-3.5 py-3 flex items-center gap-2.5 text-xs text-ink">
                <Eye className="h-4 w-4 text-muted-light shrink-0" />
                <span>
                  The driver and transporter only ever receive this view. The invoice
                  stays with you.
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-border-light flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-zari/20 px-2.5 py-1 text-[11px] font-semibold text-[#9B6B08]">
                    <Send className="h-3 w-3" />
                    {transportExtract.shared_with}
                  </span>
                  <span className="rounded-full border border-border-light px-2.5 py-1 text-[11px] text-muted-light">
                    {transportExtract.opened_status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void revokeTransportExtract()}
                  className="sutra-press inline-flex items-center gap-1.5 rounded-xl border border-border-light bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-[#FFF4F2] hover:border-conflict/40 hover:text-[#B93829]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Revoke access
                </button>
              </div>
            </>
          )}
            </>
          )}
        </div>

        {/* Right: Pre-customs check + Sight receipts */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-border-light bg-white p-4">
            <div className="flex items-center justify-between pb-3 border-b border-border-light">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <ShieldCheck className="h-4 w-4 text-[#0B8A75]" />
                Pre-customs check
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                  failedChecks > 0
                    ? "bg-[#FFF0EE] text-[#C94435]"
                    : "bg-verified/15 text-[#0B6D5E]"
                }`}
              >
                {failedChecks > 0 ? `${failedChecks} failed` : "5 passed"}
              </span>
            </div>

            <table className="mt-2 w-full text-left text-[11.5px]">
              <thead>
                <tr className="text-[10.5px] text-muted-light border-b border-border-light">
                  <th className="py-1.5 font-medium">Check</th>
                  <th className="py-1.5 font-medium">Invoice</th>
                  <th className="py-1.5 font-medium">Packing</th>
                  <th className="py-1.5 font-medium">Ship. bill</th>
                  <th className="py-1.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light/60">
                {preCustomsRows.map((row) => (
                  <tr
                    key={row.check}
                    className={row.status === "mismatch" ? "bg-[#FFF3F1]" : ""}
                  >
                    <td className="py-2 font-semibold text-ink">{row.check}</td>
                    <td
                      className={`py-2 font-mono ${
                        row.status === "mismatch" ? "font-bold text-[#C94435]" : ""
                      }`}
                    >
                      {row.invoice}
                    </td>
                    <td className="py-2 font-mono text-muted-light">
                      {row.packing_list}
                    </td>
                    <td
                      className={`py-2 font-mono ${
                        row.status === "mismatch" ? "font-bold text-[#C94435]" : ""
                      }`}
                    >
                      {row.shipping_bill}
                    </td>
                    <td className="py-2 text-right">
                      {row.status === "match" ? (
                        <Check className="h-3.5 w-3.5 text-[#0B8A75] inline" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#C94435] inline" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {failedChecks > 0 ? (
              <div className="mt-3 rounded-xl border border-conflict/25 bg-[#FFF6F4] p-3">
                <p className="text-[11px] text-ink">
                  <strong>Two digits look swapped</strong>, a USD 270.00 difference.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={fixShippingBillTotal}
                    className="sutra-press rounded-lg bg-ink px-3 py-1.5 text-[11px] font-semibold text-ivory"
                  >
                    Ask Meera to correct
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pushToast({
                        tone: "zari",
                        title: "Override logged",
                        detail: "Manual override requires exporter dual-signoff.",
                      })
                    }
                    className="sutra-press rounded-lg border border-border-light bg-white px-3 py-1.5 text-[11px] font-semibold text-ink"
                  >
                    Override
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-xl bg-verified/12 p-3 text-xs font-semibold text-[#0B6D5E]">
                All 5 deterministic checks pass. Safe to file customs.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border-light bg-white p-4">
            <h3 className="text-xs font-bold text-ink">Sight receipts</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="h-3.5 w-3.5 text-[#0B8A75]" />
                  <div>
                    <p className="font-semibold text-ink">Meera · Global Customs</p>
                    <p className="text-[10.5px] text-muted-light">
                      Shipping bill draft · 09:42
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-verified/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#0B6D5E]">
                  Sighted
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Send className="h-3.5 w-3.5 text-[#9B6B08]" />
                  <div>
                    <p className="font-semibold text-ink">SafeStore CFS</p>
                    <p className="text-[10.5px] text-muted-light">
                      Packing list v2 · 09:20
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void sightDocument("DOC-1001-PKL")}
                  className="rounded-full bg-zari/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#9B6B08] hover:bg-zari/35"
                >
                  {documents.find((d) => d.doc_id === "DOC-1001-PKL")?.badge_label ??
                    "Shared"}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Send className="h-3.5 w-3.5 text-[#9B6B08]" />
                  <div>
                    <p className="font-semibold text-ink">Ramesh · Western Road</p>
                    <p className="text-[10.5px] text-muted-light">
                      Transport extract · 08:12
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    transportExtract.revoked
                      ? "bg-[#FFF0EE] text-[#C94435]"
                      : "bg-zari/20 text-[#9B6B08]"
                  }`}
                >
                  {transportExtract.revoked ? "Revoked" : "Shared"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-muted-light">Sample data for design purposes.</p>
    </div>
  );
}
