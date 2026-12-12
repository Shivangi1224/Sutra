import { useState } from "react";
import { Check, Lock, Minus, Plus, Truck, WifiOff } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

interface DriverPhoneFlowProps {
  compact?: boolean;
}

/**
 * Transporter phone 3-tap pickup flow.
 * Strictly price-free: zero currency symbols, invoice totals, or freight quotes appear anywhere.
 */
export function DriverPhoneFlow({ compact = false }: DriverPhoneFlowProps) {
  const { submitDriverTally, isDispatchFrozen, transportExtract } = useWorkspace();

  const [started, setStarted] = useState(!compact);
  const [step, setStep] = useState<1 | 2 | 3 | "done">(1);
  const [vehicleNo, setVehicleNo] = useState("MH12 AB 4471");
  const [cartonCount, setCartonCount] = useState(20);
  const [condition, setCondition] = useState<"good" | "damaged" | "short">("good");
  const [submitting, setSubmitting] = useState(false);

  const handleHandover = async () => {
    setSubmitting(true);
    try {
      await submitDriverTally(vehicleNo, cartonCount, condition);
      setStep("done");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[360px] rounded-[2.25rem] border-[3px] border-lens/45 bg-[#F8F9FC] p-5 text-ink shadow-xl">
      <div className="flex items-center justify-between text-[11px] font-semibold text-muted-light">
        <span className="font-mono">9:41</span>
        <span className="rounded-full bg-lens/12 px-2.5 py-0.5 text-lens font-semibold">
          Transporter lens
        </span>
      </div>

      {transportExtract.revoked ? (
        <div className="my-8 rounded-2xl border border-conflict/35 bg-[#FFF4F2] p-5 text-center space-y-2">
          <Lock className="mx-auto h-6 w-6 text-[#C94435]" />
          <p className="text-sm font-bold text-[#B93829]">Access revoked</p>
          <p className="text-xs text-[#6B2D26]">
            The exporter revoked this magic link. Contact ABC Textiles for a new link.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4">
            <h2 className="text-xl font-bold leading-tight text-ink">
              Pickup: Pune to Nhava Sheva
            </h2>
            <p className="mt-1 font-mono text-[11px] text-muted-light">
              SHP-1001 · Mon 14 Dec
            </p>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="rounded-xl border border-border-light bg-white p-3.5">
              <p className="text-[11px] text-muted-light">Load</p>
              <p className="mt-0.5 text-sm font-bold text-ink tabular-nums">
                20 cartons · 250 kg
              </p>
            </div>

            <div className="rounded-xl border border-border-light bg-white p-3.5">
              <p className="text-[11px] text-muted-light">Pickup</p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                ABC Textiles, Bhosari, Pune
              </p>
            </div>

            <div className="rounded-xl border border-border-light bg-[#EEF1F7] p-3.5">
              <div className="flex items-center justify-between text-xs text-muted-light">
                <span>Invoice value</span>
                <Lock className="h-3.5 w-3.5" />
              </div>
              <div className="mt-2 h-2.5 w-24 rounded-full bg-ink/12" />
              <p className="mt-2 text-[11px] text-muted-light">
                Hidden for your role. Drivers never see prices.
              </p>
            </div>
          </div>

          {!started ? (
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="sutra-press mt-5 w-full rounded-xl bg-zari py-3 text-xs font-bold text-ink hover:bg-[#f9c75d]"
            >
              Start the 3-tap pickup
            </button>
          ) : (
            <div className="mt-4 rounded-2xl border border-border-light bg-white p-4 space-y-3.5">
              {/* Step indicators */}
              <div className="flex items-center justify-between text-[10.5px] font-semibold text-muted-light">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={step === 1 ? "text-ink font-bold" : ""}
                >
                  1. Vehicle
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className={step === 2 ? "text-ink font-bold" : ""}
                >
                  2. Count
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className={step === 3 ? "text-ink font-bold" : ""}
                >
                  3. Hand over
                </button>
              </div>

              {step === 1 && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-ink">
                    Tap 1: Vehicle number
                  </label>
                  <div className="flex items-center gap-2 rounded-xl border border-border-light bg-ivory-surface px-3 py-2">
                    <Truck className="h-4 w-4 text-muted-light shrink-0" />
                    <input
                      type="text"
                      value={vehicleNo}
                      onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                      className="w-full bg-transparent font-mono text-sm font-bold text-ink focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="sutra-press w-full rounded-xl bg-zari py-2.5 text-xs font-bold text-ink"
                  >
                    Next: count cartons
                  </button>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-ink">Tap 2: Carton count</p>
                  <div className="flex items-center justify-between rounded-xl border border-border-light bg-ivory-surface p-2.5">
                    <button
                      type="button"
                      aria-label="Decrease carton count"
                      onClick={() => setCartonCount((c) => Math.max(0, c - 1))}
                      className="sutra-press flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-border-light text-ink"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <div className="text-center">
                      <span className="font-mono text-3xl font-bold text-ink tabular-nums">
                        {cartonCount}
                      </span>
                      <p className="text-[10px] text-muted-light">cartons</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Increase carton count"
                      onClick={() => setCartonCount((c) => c + 1)}
                      className="sutra-press flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-border-light text-ink"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    {(["good", "short", "damaged"] as const).map((cond) => (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => setCondition(cond)}
                        className={`rounded-lg border py-1.5 font-semibold capitalize ${
                          condition === cond
                            ? "border-ink bg-ink text-ivory"
                            : "border-border-light bg-white text-ink"
                        }`}
                      >
                        {cond}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="sutra-press w-full rounded-xl bg-zari py-2.5 text-xs font-bold text-ink"
                  >
                    Next: hand over
                  </button>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-3">
                  <p className="text-xs font-bold text-ink">Tap 3: Hand over to CFS</p>
                  <div className="rounded-xl bg-ivory-surface p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-light">Vehicle</span>
                      <span className="font-mono font-bold text-ink">{vehicleNo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-light">Tally</span>
                      <span className="font-mono font-bold text-ink">
                        {cartonCount} cartons ({condition})
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleHandover()}
                    className="sutra-press w-full rounded-xl bg-zari py-2.5 text-xs font-bold text-ink disabled:opacity-50"
                  >
                    {submitting ? "Writing tally..." : "Confirm hand over"}
                  </button>
                </div>
              )}

              {step === "done" && (
                <div className="space-y-2.5 text-center py-1">
                  <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-verified/15 text-[#0B6D5E]">
                    <Check className="h-4 w-4" />
                  </span>
                  <p className="text-xs font-bold text-ink">
                    Tally recorded: {cartonCount} cartons ({vehicleNo})
                  </p>
                  <p className="text-[11px] text-muted-light">
                    {isDispatchFrozen
                      ? "SafeStore CFS counted 18 cartons. Conflict stays open until matched."
                      : "Matches SafeStore CFS tally (18 cartons). Dispatch cleared."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[11px] font-semibold text-lens hover:underline"
                  >
                    Update tally
                  </button>
                </div>
              )}

              <p className="flex items-center justify-center gap-1.5 text-[10px] text-muted-light pt-1">
                <WifiOff className="h-3 w-3" />
                Works offline · no login required
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
