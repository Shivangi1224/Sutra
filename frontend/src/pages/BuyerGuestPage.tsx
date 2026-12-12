import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { ShipmentStatus } from "@contracts/frontend_types";
import { api, ApiError, type GuestViewResponse } from "../lib/api";
import { StatusPill } from "../components/StatusPill";

const BUYER_MILESTONES: Array<{ status: ShipmentStatus; label: string }> = [
  { status: "BOOKED", label: "Booking Confirmed" },
  { status: "CARTING", label: "Cargo Carted at Origin CFS" },
  { status: "CUSTOMS_FILED", label: "Export Customs Filed" },
  { status: "LEO_GRANTED", label: "Customs Let Export Order" },
  { status: "GATE_IN", label: "Container Gated In at Port" },
  { status: "VESSEL_SAILED", label: "Vessel Departed" },
  { status: "DELIVERED", label: "Delivered at Destination" },
];

export function BuyerGuestPage() {
  const { token = "" } = useParams();
  const [data, setData] = useState<GuestViewResponse | null>(null);
  const [revoked403, setRevoked403] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBuyer = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getGuestView(token);
      setData(res);
      setRevoked403(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setRevoked403(true);
        setData(null);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Unable to load buyer link.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBuyer();
  }, [loadBuyer]);

  return (
    <div className="min-h-dvh bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-locked" aria-hidden="true" />
            <div>
              <div className="font-serif text-lg font-semibold text-ink">
                Buyer Confidence Link
              </div>
              <div className="font-mono text-[11px] text-ink-muted">
                Scoped Milestone View · Revocable by Exporter
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadBuyer()}
            disabled={loading}
            className="pressable inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh Status</span>
          </button>
        </header>

        {loading ? (
          <div className="rounded-2xl border border-border bg-surface p-6 text-sm text-ink-muted">
            Verifying Buyer Access Token…
          </div>
        ) : revoked403 ? (
          <div
            role="alert"
            className="rounded-2xl border border-conflict-border bg-conflict-surface p-8 text-center space-y-3"
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-conflict" aria-hidden="true" />
            <h1 className="font-serif text-2xl font-medium text-conflict">
              Access Revoked (403)
            </h1>
            <p className="mx-auto max-w-md text-sm text-ink-secondary">
              This Buyer Confidence Link has been revoked or expired. Internal
              milestones and documents are immediately inaccessible.
            </p>
            <Link
              to="/app/shipments/SHP-1001"
              className="inline-block rounded-xl border border-border-strong bg-paper px-4 py-2 text-xs text-ink"
            >
              Back to Exporter Room
            </Link>
          </div>
        ) : errorMsg || !data ? (
          <div role="alert" className="rounded-2xl border border-conflict-border bg-conflict-surface p-5 text-sm text-conflict">
            {errorMsg ?? "Invalid buyer link."}
          </div>
        ) : (
          <main className="space-y-5">
            <section className="rounded-2xl border border-border-strong bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-xs text-holding">
                    {data.passport.shipment_id} · {data.guest.label}
                  </div>
                  <h1 className="mt-1 font-serif text-2xl font-medium text-ink">
                    {data.passport.exporter_name}
                  </h1>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    {data.passport.origin_locode} → {data.passport.destination_locode} ·{" "}
                    {data.passport.incoterm} · {data.passport.container_type}
                  </p>
                </div>

                <StatusPill tone="locked" icon={<Lock className="h-3 w-3" />}>
                  Internal Pricing Hidden
                </StatusPill>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-border bg-paper p-3.5 text-xs">
                <div>
                  <div className="text-ink-muted">Cartons</div>
                  <div className="mt-0.5 font-mono font-semibold tabular-nums text-ink">
                    {data.passport.total_cartons} ctns
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Gross Weight</div>
                  <div className="mt-0.5 font-mono font-semibold tabular-nums text-ink">
                    {data.passport.total_gross_weight_kg} kg
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Current Stage</div>
                  <div className="mt-0.5 font-mono font-semibold text-holding">
                    {data.passport.status}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-6">
              <h2 className="font-serif text-lg font-medium text-ink">
                Verified Export Progress
              </h2>
              <ol className="mt-4 space-y-2.5">
                {BUYER_MILESTONES.map((step, idx) => {
                  const currentIdx = BUYER_MILESTONES.findIndex(
                    (s) => s.status === data.passport.status,
                  );
                  const done = currentIdx >= idx;
                  const active = currentIdx === idx;
                  return (
                    <li
                      key={step.status}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
                        active
                          ? "border-holding-border bg-holding-surface/50"
                          : done
                            ? "border-sighted-border/60 bg-paper"
                            : "border-border bg-paper/50 text-ink-muted"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2
                          className={`h-4 w-4 ${
                            active
                              ? "text-holding"
                              : done
                                ? "text-sighted"
                                : "text-ink-muted/40"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-ink">{step.label}</span>
                      </div>
                      <span className="font-mono text-[11px]">{step.status}</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
