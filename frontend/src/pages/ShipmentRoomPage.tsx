import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCheck2,
  Link2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
} from "lucide-react";
import type {
  ConflictStatus,
  GuestTokenInfo,
  LensRole,
  NormalizedQuote,
  QuantityConflict,
  ReverseClockStep,
  ShipmentStatus,
  TransportExtract,
} from "@contracts/frontend_types";
import { api, ApiError, type PassportLensResponse } from "../lib/api";
import { useWorkspace } from "../context/WorkspaceContext";
import { convertCurrency, formatIstDateTime, formatMoney } from "../lib/fx";
import { StatusPill } from "../components/StatusPill";
import {
  ChairsAndClockPanel,
  RfqAndQuotesPanel,
} from "../components/shipment/ChairsAndClockPanel";

const LENS_OPTIONS: Array<{ role: LensRole; label: string; subtitle: string }> = [
  { role: "exporter", label: "Exporter", subtitle: "Full Cargo Passport" },
  { role: "transporter", label: "Transporter Phone", subtitle: "Price-Free Extract" },
  { role: "customs_broker", label: "CHA (Meera)", subtitle: "Sight & Compliance" },
  { role: "admin", label: "Admin", subtitle: "Full Audit View" },
];

const FSM_STEPS: ShipmentStatus[] = [
  "RFQ_SENT",
  "QUOTE_ACCEPTED",
  "BOOKED",
  "CARTING",
  "CUSTOMS_FILED",
  "LEO_GRANTED",
  "GATE_IN",
  "VESSEL_SAILED",
  "DELIVERED",
];

export function ShipmentRoomPage() {
  const { shipmentId = "SHP-1001" } = useParams();
  const { state, actions } = useWorkspace();
  const [lensRole, setLensRole] = useState<LensRole>("exporter");
  const [passport, setPassport] = useState<PassportLensResponse | null>(null);
  const [extract, setExtract] = useState<TransportExtract | null>(null);
  const [clockSteps, setClockSteps] = useState<ReverseClockStep[]>([]);
  const [conflicts, setConflicts] = useState<QuantityConflict[]>([]);
  const [quotes, setQuotes] = useState<NormalizedQuote[]>([]);
  const [mintedTokens, setMintedTokens] = useState<GuestTokenInfo[]>([]);
  const [fsmFeedback, setFsmFeedback] = useState<{
    tone: "sighted" | "conflict";
    message: string;
  } | null>(null);
  const [docGuardResult, setDocGuardResult] = useState<{
    verified: boolean;
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lensData, extractData, clockData, conflictData, quoteData] =
        await Promise.all([
          api.getShipmentLens(shipmentId, lensRole),
          api.getTransportExtract(shipmentId),
          api.getReverseClock(shipmentId),
          api.listConflicts(shipmentId),
          api.listShipmentQuotes(shipmentId),
        ]);
      setPassport(lensData);
      setExtract(extractData);
      setClockSteps(clockData);
      setConflicts(conflictData);
      setQuotes(quoteData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to load ${shipmentId}`,
      );
    } finally {
      setLoading(false);
    }
  }, [shipmentId, lensRole]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom, state.telemetryVersion]);

  const handleResolveConflict = async (
    conflictId: string,
    status: ConflictStatus,
  ) => {
    await api.resolveConflict(conflictId, {
      status,
      resolution_note:
        status === "resolved_by_short_ship"
          ? "Confirmed 18 cartons received at CFS; short-ship addendum issued."
          : status === "resolved_by_edit"
            ? "Recounted at SafeStore CFS — confirmed 20 cartons sealed."
            : "Exporter waived variance under tolerances.",
      revised_value: status === "resolved_by_short_ship" ? 18 : 20,
    });
    await Promise.all([loadRoom(), actions.refreshTelemetry()]);
  };

  const handleSightDoc = async (docId: string) => {
    await api.sightDocument(docId, {
      sighted_by:
        lensRole === "customs_broker"
          ? "Meera (Global Customs Assist)"
          : "Authorized Reviewer",
      role: lensRole,
    });
    await Promise.all([loadRoom(), actions.refreshTelemetry()]);
  };

  const handleRunDocGuard = async () => {
    if (!passport) return;
    const res = await api.verifyDocument({
      shipment_id: shipmentId,
      doc_type: "commercial_invoice",
      hs_codes: passport.items.map((i) => i.hs_code),
      total_cartons: passport.total_cartons,
      net_weight_kg: passport.total_net_weight_kg,
      gross_weight_kg: passport.total_gross_weight_kg,
      invoice_total: passport.invoice_total ?? 8500,
    });
    setDocGuardResult({
      verified: res.verified,
      message: res.verified
        ? "Deterministic math & HS guardrail passed ($0.000): gross >= net, cartons & invoice match."
        : `Discrepancy caught: ${res.discrepancies.join("; ")}`,
    });
    await actions.refreshTelemetry();
  };

  const handleTransition = async (target: ShipmentStatus) => {
    setFsmFeedback(null);
    try {
      await api.updateMilestone(shipmentId, {
        shipment_id: shipmentId,
        target_status: target,
        actor_role: "customs_broker",
        source_channel: "xportpro",
        document_refs: ["commercial_invoice", "packing_list", "shipping_bill"],
        notes: `Triggered from Shipment Room (${lensRole} lens)`,
      });
      setFsmFeedback({
        tone: "sighted",
        message: `FSM milestone updated to ${target}.`,
      });
      await Promise.all([loadRoom(), actions.refreshTelemetry()]);
    } catch (err) {
      setFsmFeedback({
        tone: "conflict",
        message:
          err instanceof ApiError
            ? `Blocked (${err.status}): ${err.message}`
            : "Milestone transition blocked.",
      });
      await actions.refreshTelemetry();
    }
  };

  const handleMintGuest = async (lens: "transporter" | "buyer_guest") => {
    const info = await api.createGuestToken({
      shipment_id: shipmentId,
      lens,
      label:
        lens === "transporter"
          ? "Ramesh (Western Road Cargo)"
          : "Al Noor Garments (Buyer)",
      expires_hours: 72,
    });
    setMintedTokens((prev) => [info, ...prev]);
    await actions.refreshTelemetry();
  };

  const handleRevokeGuest = async (token: string) => {
    await api.revokeGuestToken(token);
    setMintedTokens((prev) =>
      prev.map((t) => (t.token === token ? { ...t, revoked: true } : t)),
    );
    await actions.refreshTelemetry();
  };

  const displayCurrency = state.currencySettings.default_currency;

  if (loading && !passport) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-ink-muted">
        Loading Cargo Passport {shipmentId}…
      </div>
    );
  }

  if (error || !passport) {
    return (
      <div role="alert" className="rounded-2xl border border-conflict-border bg-conflict-surface p-6 text-sm text-conflict">
        {error ?? "Shipment not found."}
      </div>
    );
  }

  const openConflicts = conflicts.filter((c) => c.status === "open");

  return (
    <div className="space-y-7">
      {/* Header + Presentation Lens Switcher */}
      <section className="rounded-2xl border border-border-strong bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dispatch Home</span>
            </Link>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif text-3xl font-medium tracking-tight text-ink">
                {passport.shipment_id} — {passport.exporter_name}
              </h1>
              <StatusPill tone="locked">
                {passport.origin_locode} → {passport.destination_locode}
              </StatusPill>
              <StatusPill tone="holding">{passport.status}</StatusPill>
            </div>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              {passport.incoterm} · {passport.container_type} ·{" "}
              {passport.total_cartons} cartons · {passport.total_gross_weight_kg} kg gross
            </p>
          </div>

          {/* Commercial Invoice Field: strictly omitted by server when pricing_redacted === true */}
          <div
            className={`rounded-xl border px-4 py-3 text-right ${
              passport.pricing_redacted
                ? "border-locked-border bg-locked-surface"
                : "border-border-strong bg-paper"
            }`}
          >
            <div className="flex items-center justify-end gap-1.5 text-[11px] text-ink-muted">
              <Lock className="h-3 w-3 text-locked" aria-hidden="true" />
              <span>
                {passport.pricing_redacted
                  ? "RBAC Pricing Redacted"
                  : `Invoice Value (${displayCurrency})`}
              </span>
            </div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
              {passport.pricing_redacted || passport.invoice_total === undefined
                ? "REDACTED"
                : formatMoney(
                    convertCurrency(
                      passport.invoice_total,
                      passport.currency ?? "USD",
                      displayCurrency,
                      state.currencySettings.fx_rates_to_inr,
                    ),
                    displayCurrency,
                  )}
            </div>
          </div>
        </div>

        {/* Presentation Lens Switcher */}
        <div className="mt-5 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-secondary">
              Presentation Lens Switcher (live{" "}
              <code className="font-mono text-ink">
                GET /api/shipments/{shipmentId}/lens/{lensRole}
              </code>
              )
            </span>
            {passport.pricing_redacted ? (
              <StatusPill tone="sighted">
                RBAC Proof: Commercial prices &amp; invoice omitted from JSON
              </StatusPill>
            ) : null}
          </div>

          <div
            role="tablist"
            aria-label="Presentation role lens"
            className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {LENS_OPTIONS.map((opt) => {
              const active = lensRole === opt.role;
              return (
                <button
                  key={opt.role}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setLensRole(opt.role)}
                  className={`pressable rounded-xl border px-3.5 py-2.5 text-left ${
                    active
                      ? "border-holding-border bg-holding-surface text-holding"
                      : "border-border bg-paper text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    {opt.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quantity Conflict Radar (20 vs 18 cartons) */}
      <section
        aria-label="Quantity Conflict Radar"
        className={`rounded-2xl border p-5 ${
          openConflicts.length > 0
            ? "border-conflict-border bg-conflict-surface/40"
            : "border-sighted-border bg-sighted-surface/30"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertOctagon
              className={`h-5 w-5 ${
                openConflicts.length > 0 ? "text-conflict" : "text-sighted"
              }`}
              aria-hidden="true"
            />
            <div>
              <h2 className="font-serif text-xl font-medium text-ink">
                Quantity Conflict Radar
              </h2>
              <p className="text-xs text-ink-secondary">
                Auto-freezes Ready-to-Move when pickup tally diverges from CFS inward count.
              </p>
            </div>
          </div>
          <StatusPill tone={openConflicts.length > 0 ? "conflict" : "sighted"}>
            {openConflicts.length > 0
              ? `${openConflicts.length} Blocking Discrepancy`
              : "All Tallies Reconciled"}
          </StatusPill>
        </div>

        {conflicts.length > 0 ? (
          <div className="mt-4 space-y-3">
            {conflicts.map((cnf) => (
              <div
                key={cnf.conflict_id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-strong bg-paper p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-ink">
                      {cnf.conflict_id}
                    </span>
                    <StatusPill tone={cnf.status === "open" ? "conflict" : "sighted"}>
                      {cnf.status}
                    </StatusPill>
                  </div>
                  <div className="mt-1.5 font-mono text-sm text-ink">
                    {cnf.author_a}:{" "}
                    <span className="font-semibold text-holding">{String(cnf.value_a)}</span>{" "}
                    vs {cnf.author_b}:{" "}
                    <span className="font-semibold text-conflict">{String(cnf.value_b)}</span>{" "}
                    ({cnf.field_name})
                  </div>
                  {cnf.resolution_note ? (
                    <p className="mt-1 text-sighted">{cnf.resolution_note}</p>
                  ) : null}
                </div>

                {cnf.status === "open" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleResolveConflict(cnf.conflict_id, "resolved_by_edit")
                      }
                      className="pressable rounded-lg border border-sighted-border bg-sighted-surface px-3 py-1.5 font-medium text-sighted"
                    >
                      Confirm 20 Cartons
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleResolveConflict(
                          cnf.conflict_id,
                          "resolved_by_short_ship",
                        )
                      }
                      className="pressable rounded-lg border border-holding-border bg-holding-surface px-3 py-1.5 font-medium text-holding"
                    >
                      Short-Ship (18)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveConflict(cnf.conflict_id, "waived")}
                      className="pressable rounded-lg border border-border-strong bg-surface-elevated px-3 py-1.5 text-ink-secondary hover:text-ink"
                    >
                      Waive
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Chairs + Incoterm Translator + Two-Key Baton + Reverse Cut-Off Clock */}
      <ChairsAndClockPanel passport={passport} clockSteps={clockSteps} />

      {/* 1-Click RFQ + Normalized Quote Comparison + Quote Lock */}
      <RfqAndQuotesPanel
        shipmentId={shipmentId}
        quotes={quotes}
        currencySettings={state.currencySettings}
        onActionComplete={loadRoom}
      />

      {/* Documents, Sight Receipts & Minted Price-Free Transport Extract */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-sighted" aria-hidden="true" />
              <h2 className="font-serif text-xl font-medium text-ink">
                Sight Receipts &amp; Pre-Customs Guardrail
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void handleRunDocGuard()}
              className="pressable rounded-lg border border-border-strong bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink hover:border-sighted"
            >
              Verify Doc Math ($0.000)
            </button>
          </div>

          {docGuardResult ? (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                docGuardResult.verified
                  ? "border-sighted-border bg-sighted-surface text-sighted"
                  : "border-conflict-border bg-conflict-surface text-conflict"
              }`}
            >
              {docGuardResult.message}
            </div>
          ) : null}

          <div className="space-y-2.5">
            {passport.sight_receipts.length === 0 ? (
              <div className="rounded-xl border border-border bg-paper p-4 text-xs text-ink-muted">
                No commercial documents visible under the{" "}
                <span className="font-mono text-ink">{lensRole}</span> lens.
              </div>
            ) : (
              passport.sight_receipts.map((doc) => {
                const isSighted = doc.sight_status === "sighted";
                return (
                  <div
                    key={doc.doc_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-paper p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-ink">
                          {doc.doc_type} (v{doc.version})
                        </span>
                        <StatusPill tone={isSighted ? "sighted" : "holding"}>
                          {doc.sight_status}
                        </StatusPill>
                      </div>
                      <div className="mt-1 text-ink-muted">
                        {isSighted && doc.sighted_by
                          ? `Sighted by ${doc.sighted_by} · ${doc.sighted_at ? formatIstDateTime(doc.sighted_at) : ""}`
                          : `Shared with: ${doc.shared_with_roles.join(", ")}`}
                      </div>
                    </div>

                    {!isSighted ? (
                      <button
                        type="button"
                        onClick={() => void handleSightDoc(doc.doc_id)}
                        className="pressable inline-flex items-center gap-1.5 rounded-lg border border-holding-border bg-holding-surface px-3 py-1.5 text-xs font-semibold text-holding"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sight Receipt</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sighted">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Minted Price-Free Transport Extract */}
        <section className="rounded-2xl border border-locked-border/80 bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-locked" aria-hidden="true" />
              <h2 className="font-serif text-xl font-medium text-ink">
                Minted Price-Free Transport Extract
              </h2>
            </div>
            <StatusPill tone="locked">Zero Commercial Prices</StatusPill>
          </div>

          {extract ? (
            <div className="space-y-3 rounded-xl border border-border bg-paper p-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-ink-muted">Shipper</div>
                  <div className="mt-0.5 font-medium text-ink">{extract.shipper_name}</div>
                </div>
                <div>
                  <div className="text-ink-muted">Cargo Tally</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                    {extract.total_packages} packages · {extract.gross_weight_kg} kg
                  </div>
                </div>
              </div>
              <div>
                <div className="text-ink-muted">Pickup Dispatch</div>
                <div className="mt-0.5 text-ink-secondary">{extract.pickup_address}</div>
              </div>
              <div>
                <div className="text-ink-muted">Delivery CFS / Port Gate</div>
                <div className="mt-0.5 text-ink-secondary">{extract.delivery_address}</div>
              </div>
              <div className="rounded-lg border border-locked-border/50 bg-locked-surface/40 px-3 py-2 text-[11px] text-locked">
                {extract.handling_notes}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Strict FSM State Machine & Magic-Link Guest Mint/Revoke */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <h2 className="font-serif text-xl font-medium text-ink">
            Strict Shipment Finite State Machine
          </h2>
          <p className="text-xs text-ink-muted">
            Click the next valid step, or test jumping straight to{" "}
            <code className="font-mono text-conflict">VESSEL_SAILED</code> to trigger a
            live <code className="font-mono">422</code> guardrail &amp; CoordinationTicket.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FSM_STEPS.map((step) => {
              const isCurrent = passport.status === step;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => void handleTransition(step)}
                  className={`pressable rounded-lg border px-2.5 py-1.5 font-mono text-[11px] ${
                    isCurrent
                      ? "border-holding-border bg-holding-surface font-semibold text-holding"
                      : "border-border bg-paper text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  {step}
                </button>
              );
            })}
          </div>
          {fsmFeedback ? (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                fsmFeedback.tone === "sighted"
                  ? "border-sighted-border bg-sighted-surface text-sighted"
                  : "border-conflict-border bg-conflict-surface text-conflict"
              }`}
            >
              {fsmFeedback.message}
            </div>
          ) : null}
        </section>

        {/* Magic-Link Guest Seats */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-medium text-ink">
                Magic-Link Guest Seats &amp; Instant Revoke
              </h2>
              <p className="text-xs text-ink-muted">
                Mint zero-login links for Driver (/g/:token) &amp; Overseas Buyer (/c/:token).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleMintGuest("transporter")}
              className="pressable inline-flex items-center gap-1.5 rounded-xl border border-guest-border bg-guest-surface px-3.5 py-2 text-xs font-medium text-guest"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mint Driver Link (/g)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleMintGuest("buyer_guest")}
              className="pressable inline-flex items-center gap-1.5 rounded-xl border border-locked-border bg-locked-surface px-3.5 py-2 text-xs font-medium text-locked"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mint Buyer Confidence Link (/c)</span>
            </button>
          </div>

          {mintedTokens.length > 0 ? (
            <div className="space-y-2 pt-1">
              {mintedTokens.map((tok) => {
                const path =
                  tok.lens === "buyer_guest" ? `/c/${tok.token}` : `/g/${tok.token}`;
                return (
                  <div
                    key={tok.token}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-paper px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-ink">{tok.label}</div>
                      <Link
                        to={path}
                        className="font-mono text-[11px] text-holding hover:underline"
                      >
                        {path}
                      </Link>
                    </div>
                    <div className="flex items-center gap-2">
                      {tok.revoked ? (
                        <StatusPill tone="conflict" icon={<ShieldAlert className="h-3 w-3" />}>
                          Revoked (403)
                        </StatusPill>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleRevokeGuest(tok.token)}
                          className="pressable inline-flex items-center gap-1 rounded-lg border border-conflict-border bg-conflict-surface px-2.5 py-1 text-[11px] font-semibold text-conflict"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Revoke Now</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Mint a link above to test 3-tap Driver tally or immediate 403 revocation.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
