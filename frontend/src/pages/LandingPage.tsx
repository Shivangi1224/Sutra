import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  Anchor,
  CheckCircle2,
  Compass,
  FileCheck2,
  Lock,
  ShieldCheck,
  Smartphone,
  Truck,
  Warehouse,
} from "lucide-react";
import { api } from "../lib/api";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface JourneyStop {
  id: string;
  role: string;
  company: string;
  location: string;
  batonNote: string;
  rbacBadge: string;
  x: number;
  y: number;
}

const PUNE_TO_JEBEL_ALI_STOPS: JourneyStop[] = [
  {
    id: "factory",
    role: "Exporter",
    company: "ABC Textiles",
    location: "Pune, MH",
    batonNote: "Mints canonical Cargo Passport SHP-1001 · FOB Nhava Sheva",
    rbacBadge: "Full Passport Owner",
    x: 70,
    y: 170,
  },
  {
    id: "truck",
    role: "Transporter",
    company: "Western Road Cargo",
    location: "Pune → Panvel",
    batonNote: "Driver Ramesh confirms 20 cartons in 3 taps · MH04-AB-1234",
    rbacBadge: "Price-Free Transport Extract",
    x: 245,
    y: 120,
  },
  {
    id: "cfs",
    role: "Warehouse / CFS",
    company: "SafeStore CFS",
    location: "Nhava Sheva (INNSA)",
    batonNote: "Gate clerk logs 18 cartons → Conflict Radar freezes dispatch",
    rbacBadge: "Carton Tally Guardrail",
    x: 430,
    y: 175,
  },
  {
    id: "customs",
    role: "Customs Broker (CHA)",
    company: "Global Customs Assist",
    location: "JNPT Customs",
    batonNote: "Meera records Sight Receipt on Invoice + files Shipping Bill",
    rbacBadge: "Sight Receipt Verified",
    x: 615,
    y: 115,
  },
  {
    id: "vessel",
    role: "Forwarder & Vessel",
    company: "Mumbai Freight Solutions",
    location: "Arabian Sea Feeder",
    batonNote: "Quote QT-1001-A locked · 409 blocks post-award rate drift",
    rbacBadge: "Quote Locked",
    x: 790,
    y: 165,
  },
  {
    id: "buyer",
    role: "Buyer Guest",
    company: "Al Noor Garments",
    location: "Jebel Ali (AEJEA)",
    batonNote: "Calm milestone confidence link (/c/:token), revocable in 1 click",
    rbacBadge: "Scoped Buyer Lens",
    x: 940,
    y: 118,
  },
];

const ROUTE_PATH_D =
  "M 70 170 C 135 170, 180 120, 245 120 C 310 120, 365 175, 430 175 C 495 175, 550 115, 615 115 C 680 115, 725 165, 790 165 C 855 165, 890 118, 940 118";

export function LandingPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const pinSectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [activeStopIndex, setActiveStopIndex] = useState(0);
  const [mintingLink, setMintingLink] = useState<"driver" | "buyer" | null>(
    null,
  );
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Lenis smooth scroll ONLY on landing page when motion is allowed
  useEffect(() => {
    if (reducedMotion) return;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onLenisScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [reducedMotion]);

  // One pinned GSAP ScrollTrigger story: Pune -> Jebel Ali
  useGSAP(
    () => {
      const pathEl = pathRef.current;
      const pinEl = pinSectionRef.current;
      if (!pathEl || !pinEl) return;

      const totalLength = pathEl.getTotalLength();

      if (reducedMotion) {
        gsap.set(pathEl, {
          strokeDasharray: totalLength,
          strokeDashoffset: 0,
        });
        setActiveStopIndex(PUNE_TO_JEBEL_ALI_STOPS.length - 1);
        return;
      }

      gsap.set(pathEl, {
        strokeDasharray: totalLength,
        strokeDashoffset: totalLength,
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: pinEl,
          start: "top top",
          end: "+=1900",
          pin: true,
          scrub: 0.6,
          onUpdate: (self) => {
            const idx = Math.min(
              PUNE_TO_JEBEL_ALI_STOPS.length - 1,
              Math.floor(self.progress * PUNE_TO_JEBEL_ALI_STOPS.length),
            );
            setActiveStopIndex(idx);
          },
        },
      });

      tl.to(pathEl, {
        strokeDashoffset: 0,
        ease: "none",
        duration: 1,
      });
    },
    { scope: containerRef, dependencies: [reducedMotion] },
  );

  const openMagicGuest = async (kind: "driver" | "buyer") => {
    setMintingLink(kind);
    try {
      const tokenInfo = await api.createGuestToken({
        shipment_id: "SHP-1001",
        lens: kind === "driver" ? "transporter" : "buyer_guest",
        label:
          kind === "driver"
            ? "Ramesh (Western Road Cargo)"
            : "Al Noor Garments (Dubai Buyer)",
        expires_hours: 72,
      });
      navigate(
        kind === "driver" ? `/g/${tokenInfo.token}` : `/c/${tokenInfo.token}`,
      );
    } catch {
      navigate("/app/shipments/SHP-1001");
    } finally {
      setMintingLink(null);
    }
  };

  const activeStop = PUNE_TO_JEBEL_ALI_STOPS[activeStopIndex];

  return (
    <div ref={containerRef} className="min-h-dvh bg-paper text-ink">
      {/* Top navigation */}
      <header className="border-b border-border bg-paper/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-strong bg-surface font-serif text-lg font-semibold text-holding"
            >
              S
            </span>
            <div>
              <div className="font-serif text-base font-semibold tracking-tight">
                Sutra × Logithon
              </div>
              <div className="font-mono text-[11px] text-ink-muted" translate="no">
                Softlink XportPRO ↔ Logi-Sys Layer
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/app/discover"
              className="hidden rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink sm:inline-flex"
            >
              Verified LSP Directory
            </Link>
            <Link
              to="/app"
              className="pressable inline-flex items-center gap-2 rounded-lg bg-holding px-4 py-2 text-xs font-semibold text-paper"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-5 pt-16 pb-14 sm:pt-24 sm:pb-20">
        <div className="max-w-3xl">
          <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-[-0.025em] text-ink sm:text-6xl">
            Five companies never share one version of the truth. Until the Cargo
            Passport.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Indian MSME exporters do not fail because they cannot find a truck.
            They fail because the transporter, CFS warehouse, customs broker, and
            forwarder keep separate spreadsheets while the exporter chases every
            status by phone.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/app/shipments/SHP-1001"
              className="pressable inline-flex items-center gap-2 rounded-xl bg-holding px-5 py-3 text-sm font-semibold text-paper"
            >
              <Anchor className="h-4 w-4" aria-hidden="true" />
              <span>Inspect SHP-1001 Room</span>
            </Link>
            <Link
              to="/app"
              className="pressable inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-3 text-sm font-medium text-ink hover:border-holding"
            >
              <span>Exporter Home &amp; Night Card</span>
            </Link>
            <button
              type="button"
              onClick={() => void openMagicGuest("driver")}
              disabled={mintingLink !== null}
              className="pressable inline-flex items-center gap-2 rounded-xl border border-guest-border bg-guest-surface px-4 py-3 text-sm font-medium text-guest hover:brightness-110 disabled:opacity-60"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>
                {mintingLink === "driver"
                  ? "Minting Driver Link…"
                  : "Launch 3-Tap Driver View"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void openMagicGuest("buyer")}
              disabled={mintingLink !== null}
              className="pressable inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-ink-secondary hover:border-border-strong hover:text-ink disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {mintingLink === "buyer"
                  ? "Minting Buyer Link…"
                  : "Buyer Confidence Link"}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Pinned GSAP ScrollTrigger Route Story */}
      <section
        ref={pinSectionRef}
        aria-label="Pune to Jebel Ali Cargo Passport Journey"
        className="border-y border-border bg-surface/70 py-10 sm:py-14"
      >
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                Pune → Nhava Sheva (INNSA) → Jebel Ali (AEJEA)
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                {reducedMotion
                  ? "Select any partner stop below to inspect its Two-Key Baton handoff and RBAC field projection."
                  : "Scroll to trace SHP-1001 across all six chairs as the Two-Key Baton advances."}
              </p>
            </div>
            <div className="rounded-lg border border-border-strong bg-paper px-3 py-1.5 font-mono text-xs text-holding tabular-nums">
              Stop {activeStopIndex + 1} / {PUNE_TO_JEBEL_ALI_STOPS.length} ·{" "}
              {activeStop.role}
            </div>
          </div>

          {/* Custom Authored SVG Route */}
          <div className="mt-6 rounded-2xl border border-border-strong bg-paper p-4 sm:p-6">
            <svg
              viewBox="0 0 1010 245"
              className="w-full h-auto"
              role="img"
              aria-label="Custom SVG trade lane from Pune to Jebel Ali showing six partner stops"
            >
              {/* Subtle port coordinate grid */}
              <line
                x1="40"
                y1="212"
                x2="970"
                y2="212"
                stroke="#232A37"
                strokeWidth="1"
              />
              {/* Background guide path */}
              <path
                d={ROUTE_PATH_D}
                fill="none"
                stroke="#232A37"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Animated golden baton path */}
              <path
                ref={pathRef}
                d={ROUTE_PATH_D}
                fill="none"
                stroke="#E5A024"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {PUNE_TO_JEBEL_ALI_STOPS.map((stop, idx) => {
                const reached = idx <= activeStopIndex;
                const isCurrent = idx === activeStopIndex;
                return (
                  <g
                    key={stop.id}
                    className="cursor-pointer"
                    onClick={() => setActiveStopIndex(idx)}
                  >
                    <circle
                      cx={stop.x}
                      cy={stop.y}
                      r={isCurrent ? 16 : 11}
                      fill={reached ? "#22C57E" : "#11151C"}
                      stroke={
                        isCurrent
                          ? "#E5A024"
                          : reached
                            ? "#22C57E"
                            : "#323C4E"
                      }
                      strokeWidth={isCurrent ? 3 : 2}
                    />
                    <text
                      x={stop.x}
                      y={stop.y + 4}
                      textAnchor="middle"
                      fill={reached ? "#0A0C10" : "#939BA8"}
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                    >
                      {idx + 1}
                    </text>
                    <text
                      x={stop.x}
                      y={stop.y - 24}
                      textAnchor="middle"
                      fill={isCurrent ? "#F2F0EA" : "#939BA8"}
                      fontSize="11"
                      fontFamily="Outfit, sans-serif"
                      fontWeight={isCurrent ? "600" : "500"}
                    >
                      {stop.role}
                    </text>
                    <text
                      x={stop.x}
                      y={stop.y + 34}
                      textAnchor="middle"
                      fill="#939BA8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {stop.location}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Chair & Baton Readout Strip */}
            <div className="mt-5 grid gap-4 border-t border-border pt-5 lg:grid-cols-3">
              <div>
                <div className="text-xs text-ink-muted">Active Chair</div>
                <div className="mt-1 font-serif text-lg font-medium text-ink">
                  {activeStop.company}
                </div>
                <div className="font-mono text-xs text-holding">
                  {activeStop.role} · {activeStop.location}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">Two-Key Baton State</div>
                <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                  {activeStop.batonNote}
                </p>
              </div>
              <div className="flex flex-col justify-between gap-2 rounded-xl border border-locked-border bg-locked-surface px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-locked">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Server-Side RBAC Lens</span>
                </div>
                <div className="text-sm font-medium text-ink">
                  {activeStop.rbacBadge}
                </div>
              </div>
            </div>

            {/* Interactive Chair Pills */}
            <div className="mt-4 flex flex-wrap gap-2">
              {PUNE_TO_JEBEL_ALI_STOPS.map((stop, idx) => {
                const filled = idx <= activeStopIndex;
                const current = idx === activeStopIndex;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => setActiveStopIndex(idx)}
                    className={`pressable inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      current
                        ? "border-holding-border bg-holding-surface text-holding"
                        : filled
                          ? "border-sighted-border bg-sighted-surface text-sighted"
                          : "border-border bg-surface text-ink-muted hover:text-ink"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{stop.role}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Pillars (Three Concrete Systems) */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-6">
            <Compass className="h-5 w-5 text-holding" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-xl font-medium text-ink">
              HS-Proven Discovery &amp; Variance Hygiene
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Filter partners by verified HS Chapter clearances, inspect
              Quote-to-Invoice Variance %, compare free detention days side by
              side, and lock awarded rates against silent drift.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6">
            <Truck className="h-5 w-5 text-sighted" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-xl font-medium text-ink">
              Three Doors, One Canonical Passport
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Enterprise LSPs sync via Logi-Sys webhooks; transporters reply on
              WhatsApp or a 3-tap link; exporters stay in XportPRO. Cached
              mappings run deterministically at $0.000.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6">
            <Warehouse className="h-5 w-5 text-locked" aria-hidden="true" />
            <h3 className="mt-4 font-serif text-xl font-medium text-ink">
              Conflict Radar &amp; Sight Receipts
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Pickup vs CFS carton mismatches (20 vs 18) freeze dispatch before
              port gate-in, while CHA Sight Receipts prove who actually viewed
              the latest commercial invoice.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-strong bg-surface p-6">
          <div>
            <h3 className="font-serif text-xl font-medium text-ink">
              Ready to inspect the live workspace?
            </h3>
            <p className="mt-1 text-sm text-ink-muted">
              Switch RBAC lenses on SHP-1001, run 1-click multi-channel RFQs, or
              test Live FX conversion across INR, USD, EUR, AED, GBP, and SGD.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/discover"
              className="pressable inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface-elevated px-4 py-2.5 text-sm font-medium text-ink hover:border-holding"
            >
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>Compare Verified LSPs</span>
            </Link>
            <Link
              to="/app"
              className="pressable inline-flex items-center gap-2 rounded-xl bg-holding px-5 py-2.5 text-sm font-semibold text-paper"
            >
              <span>Enter Sutra Workspace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
