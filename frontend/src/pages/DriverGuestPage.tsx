import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Languages,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Truck,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { GuestTallyUpdate } from "@contracts/frontend_types";
import { api, ApiError, type GuestViewResponse } from "../lib/api";

const COPY = {
  en: {
    title: "3-Tap Driver Pickup Tally",
    subtitle: "Price-Free Transport Extract · No login required",
    vehicleLabel: "1. Vehicle Number",
    cartonLabel: "2. Carton Count (Tally)",
    conditionLabel: "3. Cargo Condition",
    good: "Good",
    short: "Short",
    damaged: "Damaged",
    submit: "Confirm Pickup Tally",
    submitting: "Recording…",
    offlineQueued: "Saved offline. Will sync idempotently when network returns.",
    synced: "Pickup tally recorded on Cargo Passport",
    conflictWarn: "Carton mismatch detected — Conflict Radar notified",
    revokedTitle: "Access Revoked (403)",
    revokedDesc: "The exporter revoked this driver link. All shipment data is locked.",
    expected: "Expected",
    route: "Route",
    offlineMode: "Offline Mode",
    onlineMode: "Online",
    syncNow: "Sync Queued Tally",
  },
  hi: {
    title: "3-टैप ड्राइवर कार्टन टैली",
    subtitle: "कीमत-मुक्त ट्रांसपोर्ट पर्ची · लॉगिन की ज़रूरत नहीं",
    vehicleLabel: "1. गाड़ी नंबर",
    cartonLabel: "2. कार्टन गिनती",
    conditionLabel: "3. माल की स्थिति",
    good: "सही (Good)",
    short: "कम (Short)",
    damaged: "क्षतिग्रस्त",
    submit: "पिकअप टैली कन्फ़र्म करें",
    submitting: "सेव हो रहा है…",
    offlineQueued: "ऑफ़लाइन सेव किया गया। नेटवर्क आने पर सिंक होगा।",
    synced: "कार्गो पासपोर्ट पर पिकअप टैली दर्ज हो गई",
    conflictWarn: "गिनती में अंतर — कॉन्फ़्लिक्ट रडार को सूचना भेजी गई",
    revokedTitle: "एक्सेस रद्द कर दिया गया (403)",
    revokedDesc: "निर्यातक ने यह लिंक बंद कर दिया है। सभी विवरण सुरक्षित रूप से लॉक हैं।",
    expected: "अपेक्षित",
    route: "रूट",
    offlineMode: "ऑफ़लाइन मोड",
    onlineMode: "ऑनलाइन",
    syncNow: "रुकी हुई टैली सिंक करें",
  },
} as const;

export function DriverGuestPage() {
  const { token = "" } = useParams();
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [data, setData] = useState<GuestViewResponse | null>(null);
  const [revoked403, setRevoked403] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [vehicleNo, setVehicleNo] = useState("MH04-AB-1234");
  const [packageCount, setPackageCount] = useState(20);
  const [condition, setCondition] = useState<"good" | "short" | "damaged">("good");
  const [simulateOffline, setSimulateOffline] = useState(!navigator.onLine);
  const [queuedTally, setQueuedTally] = useState<GuestTallyUpdate | null>(() => {
    try {
      const raw = localStorage.getItem(`sutra_driver_queue_${token}`);
      return raw ? (JSON.parse(raw) as GuestTallyUpdate) : null;
    } catch {
      return null;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState<{
    tone: "ok" | "warn";
    text: string;
  } | null>(null);

  const t = COPY[lang];

  const loadGuest = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getGuestView(token);
      setData(res);
      setRevoked403(false);
      setPackageCount(res.passport.total_cartons || 20);
      localStorage.setItem(`sutra_driver_cache_${token}`, JSON.stringify(res));
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setRevoked403(true);
        setData(null);
        localStorage.removeItem(`sutra_driver_cache_${token}`);
      } else {
        // Fallback to cached extract when offline
        const cached = localStorage.getItem(`sutra_driver_cache_${token}`);
        if (cached) {
          setData(JSON.parse(cached) as GuestViewResponse);
        } else {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load driver link.");
        }
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadGuest();
  }, [loadGuest]);

  const flushTally = async (payload: GuestTallyUpdate) => {
    setSubmitting(true);
    setReceiptMsg(null);
    try {
      const res = await api.submitGuestTally(token, payload);
      localStorage.removeItem(`sutra_driver_queue_${token}`);
      setQueuedTally(null);
      setReceiptMsg({
        tone: res.conflict ? "warn" : "ok",
        text: res.conflict
          ? `${t.conflictWarn} (${res.package_count} vs ${res.expected_cartons})`
          : `${t.synced} (${res.tally_id})`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setRevoked403(true);
        setData(null);
        localStorage.removeItem(`sutra_driver_cache_${token}`);
      } else {
        localStorage.setItem(`sutra_driver_queue_${token}`, JSON.stringify(payload));
        setQueuedTally(payload);
        setReceiptMsg({ tone: "warn", text: t.offlineQueued });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    const payload: GuestTallyUpdate = {
      vehicle_no: vehicleNo.trim() || "MH04-AB-1234",
      package_count: packageCount,
      condition,
      captured_at: new Date().toISOString(),
      client_seq_id: `drv-${token}-${Date.now()}`,
    };

    if (simulateOffline || !navigator.onLine) {
      localStorage.setItem(`sutra_driver_queue_${token}`, JSON.stringify(payload));
      setQueuedTally(payload);
      setReceiptMsg({ tone: "warn", text: t.offlineQueued });
      return;
    }

    await flushTally(payload);
  };

  return (
    <div className="min-h-dvh bg-paper px-3 py-5 text-ink">
      <div className="mx-auto max-w-[430px] space-y-4">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-3">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-guest" aria-hidden="true" />
            <span className="font-serif text-base font-semibold text-ink">
              Sutra Driver
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSimulateOffline((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                simulateOffline
                  ? "border-holding-border bg-holding-surface text-holding"
                  : "border-sighted-border bg-sighted-surface text-sighted"
              }`}
            >
              {simulateOffline ? (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Wifi className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{simulateOffline ? t.offlineMode : t.onlineMode}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === "en" ? "hi" : "en"))}
              aria-label="Toggle Hindi or English"
              className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-ink"
            >
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "en" ? "हिं" : "EN"}</span>
            </button>
          </div>
        </header>

        {loading ? (
          <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-ink-muted">
            Loading…
          </div>
        ) : revoked403 ? (
          <div
            role="alert"
            className="rounded-2xl border border-conflict-border bg-conflict-surface p-6 text-center space-y-3"
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-conflict" aria-hidden="true" />
            <h1 className="font-serif text-2xl font-medium text-conflict">
              {t.revokedTitle}
            </h1>
            <p className="text-sm text-ink-secondary">{t.revokedDesc}</p>
            <Link
              to="/app/shipments/SHP-1001"
              className="inline-block rounded-xl border border-border-strong bg-paper px-4 py-2 text-xs text-ink"
            >
              Return to Exporter Room
            </Link>
          </div>
        ) : errorMsg || !data ? (
          <div role="alert" className="rounded-2xl border border-conflict-border bg-conflict-surface p-5 text-sm text-conflict">
            {errorMsg ?? "Invalid link."}
          </div>
        ) : (
          <main className="space-y-4">
            {/* Price-Free Header Card */}
            <section className="rounded-2xl border border-guest-border bg-surface p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-holding">
                  {data.passport.shipment_id}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-locked-border bg-locked-surface px-2.5 py-0.5 text-[11px] font-medium text-locked">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Price-Free</span>
                </span>
              </div>
              <h1 className="font-serif text-xl font-medium text-ink">
                {t.title}
              </h1>
              <p className="text-xs text-ink-muted">{t.subtitle}</p>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-paper p-3 text-xs">
                <div>
                  <div className="text-ink-muted">{t.route}</div>
                  <div className="font-mono font-semibold text-ink">
                    {data.passport.origin_locode} → {data.passport.destination_locode}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">{t.expected}</div>
                  <div className="font-mono font-semibold tabular-nums text-ink">
                    {data.passport.total_cartons} ctns · {data.passport.total_gross_weight_kg} kg
                  </div>
                </div>
              </div>
            </section>

            {/* Tap 1: Vehicle No */}
            <section className="rounded-2xl border border-border bg-surface p-4">
              <label
                htmlFor="driver-vehicle"
                className="block text-sm font-semibold text-ink"
              >
                {t.vehicleLabel}
              </label>
              <input
                id="driver-vehicle"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                spellCheck={false}
                className="mt-2 min-h-12 w-full rounded-xl border border-border-strong bg-paper px-4 font-mono text-lg font-semibold text-ink"
              />
            </section>

            {/* Tap 2: Big Carton Tally */}
            <section className="rounded-2xl border border-border bg-surface p-4">
              <div className="text-sm font-semibold text-ink">{t.cartonLabel}</div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-label="Decrease carton count"
                  onClick={() => setPackageCount((c) => Math.max(0, c - 1))}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border border-border-strong bg-paper text-ink active:scale-95"
                >
                  <Minus className="h-6 w-6" aria-hidden="true" />
                </button>
                <div className="font-mono text-5xl font-bold tabular-nums text-holding">
                  {packageCount}
                </div>
                <button
                  type="button"
                  aria-label="Increase carton count"
                  onClick={() => setPackageCount((c) => c + 1)}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border border-border-strong bg-paper text-ink active:scale-95"
                >
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPackageCount(20);
                    setCondition("good");
                  }}
                  className="flex-1 rounded-lg border border-border bg-paper py-2 font-mono text-xs text-ink-secondary"
                >
                  Tap 20 (Match)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPackageCount(18);
                    setCondition("short");
                  }}
                  className="flex-1 rounded-lg border border-conflict-border/70 bg-conflict-surface/40 py-2 font-mono text-xs text-conflict"
                >
                  Tap 18 (Short Test)
                </button>
              </div>
            </section>

            {/* Tap 3: Condition + Confirm */}
            <section className="rounded-2xl border border-border bg-surface p-4 space-y-3">
              <div className="text-sm font-semibold text-ink">{t.conditionLabel}</div>
              <div className="grid grid-cols-3 gap-2">
                {(["good", "short", "damaged"] as const).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setCondition(cond)}
                    className={`min-h-12 rounded-xl border text-xs font-semibold ${
                      condition === cond
                        ? cond === "good"
                          ? "border-sighted-border bg-sighted-surface text-sighted"
                          : "border-conflict-border bg-conflict-surface text-conflict"
                        : "border-border bg-paper text-ink-secondary"
                    }`}
                  >
                    {t[cond]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={submitting}
                className="min-h-14 w-full rounded-xl bg-holding text-base font-bold text-paper active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? t.submitting : t.submit}
              </button>
            </section>

            {queuedTally && !simulateOffline ? (
              <button
                type="button"
                onClick={() => void flushTally(queuedTally)}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-holding-border bg-holding-surface text-xs font-semibold text-holding"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>{t.syncNow}</span>
              </button>
            ) : null}

            {receiptMsg ? (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-2.5 rounded-2xl border p-4 text-xs font-medium ${
                  receiptMsg.tone === "ok"
                    ? "border-sighted-border bg-sighted-surface text-sighted"
                    : "border-holding-border bg-holding-surface text-holding"
                }`}
              >
                {receiptMsg.tone === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{receiptMsg.text}</span>
              </div>
            ) : null}

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => void loadGuest()}
                className="text-xs text-ink-muted underline hover:text-ink"
              >
                Check Access Status (Test 403 Revoke)
              </button>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
