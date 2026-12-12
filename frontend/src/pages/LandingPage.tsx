import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { motion } from "motion/react";
import * as Tabs from "@radix-ui/react-tabs";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Cpu,
  Eye,
  FileSpreadsheet,
  FileText,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Play,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useWorkspace } from "../context/WorkspaceContext";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type LandingLens = "exporter" | "transporter" | "customs_broker" | "buyer_guest";

const PERMISSION_ROWS: Array<{
  label: string;
  access: Record<LandingLens, boolean>;
}> = [
  {
    label: "Pickup address and contact",
    access: { exporter: true, transporter: true, customs_broker: false, buyer_guest: false },
  },
  {
    label: "Carton count and weight",
    access: { exporter: true, transporter: true, customs_broker: true, buyer_guest: false },
  },
  {
    label: "Commercial invoice value",
    access: { exporter: true, transporter: false, customs_broker: true, buyer_guest: false },
  },
  {
    label: "HS code and customs documents",
    access: { exporter: true, transporter: false, customs_broker: true, buyer_guest: false },
  },
  {
    label: "Freight quote and charges",
    access: { exporter: true, transporter: false, customs_broker: false, buyer_guest: false },
  },
  {
    label: "Vehicle and driver",
    access: { exporter: true, transporter: true, customs_broker: false, buyer_guest: false },
  },
  {
    label: "Approved milestones",
    access: { exporter: true, transporter: true, customs_broker: true, buyer_guest: true },
  },
];

const HERO_INPUTS = [
  {
    id: "whatsapp",
    title: "WhatsApp",
    subtitle: "leo granted, stuffed 18 ctns",
    icon: MessageCircle,
    accent: "#3DDBC0",
    y: 52,
  },
  {
    id: "excel",
    title: "Excel sheet",
    subtitle: "Job No · POL · Cartons",
    icon: FileSpreadsheet,
    accent: "#3DDBC0",
    y: 124,
  },
  {
    id: "gmail",
    title: "Gmail",
    subtitle: "Re: Pickup SHP-1001 — confirmed",
    icon: Mail,
    accent: "#FF6B5A",
    y: 196,
  },
  {
    id: "logisys",
    title: "Logi-Sys webhook",
    subtitle: "booking.updated · idempotent",
    icon: Webhook,
    accent: "#7C6CFF",
    y: 268,
  },
  {
    id: "magiclink",
    title: "Magic link",
    subtitle: "One tap · no login",
    icon: Link2,
    accent: "#F7B93E",
    y: 340,
  },
];

const THREAD_PATHS = [
  "M 224 52 C 330 52, 368 196, 472 196",
  "M 224 124 C 325 124, 372 196, 472 196",
  "M 224 196 C 320 196, 390 196, 472 196",
  "M 224 268 C 325 268, 372 196, 472 196",
  "M 224 340 C 330 340, 368 196, 472 196",
];

export function LandingPage() {
  const navigate = useNavigate();
  const { pushToast } = useWorkspace();

  const pageRef = useRef<HTMLDivElement>(null);
  const pinSectionRef = useRef<HTMLDivElement>(null);
  const threadRefs = useRef<Array<SVGPathElement | null>>([]);
  const nodeRef = useRef<SVGGElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const passportRef = useRef<HTMLDivElement>(null);
  const footerLineRef = useRef<SVGPathElement>(null);

  const [activeLens, setActiveLens] = useState<LandingLens>("transporter");
  const [tourOpen, setTourOpen] = useState(false);
  const [hinglishConfirmed, setHinglishConfirmed] = useState(false);
  const [recountSent, setRecountSent] = useState(false);
  const [meeraCorrected, setMeeraCorrected] = useState(false);
  const [sightRevoked, setSightRevoked] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);

  // Detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Lenis smooth scroll on the landing page only
  useEffect(() => {
    if (prefersReduced) return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [prefersReduced]);

  // Single GSAP ScrollTrigger pin on the hero diagram + footer gold route stroke draw
  useGSAP(
    () => {
      const threads = threadRefs.current.filter(Boolean) as SVGPathElement[];
      threads.forEach((p) => {
        const len = p.getTotalLength();
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = prefersReduced ? "0" : `${len}`;
      });

      const footerLine = footerLineRef.current;
      if (footerLine) {
        const fLen = footerLine.getTotalLength();
        footerLine.style.strokeDasharray = `${fLen}`;
        footerLine.style.strokeDashoffset = prefersReduced ? "0" : `${fLen}`;
      }

      if (prefersReduced) {
        if (labelRef.current) labelRef.current.style.opacity = "1";
        if (chipRef.current) chipRef.current.style.opacity = "1";
        if (passportRef.current) passportRef.current.style.opacity = "1";
        return;
      }

      // Hero pinned timeline: linear, no bounce, scrubs five gold threads in exact order
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: pinSectionRef.current,
          start: "top 12%",
          end: "+=960",
          pin: true,
          scrub: true,
          anticipatePin: 1,
        },
      });

      threads.forEach((path, idx) => {
        tl.to(
          path,
          {
            strokeDashoffset: 0,
            duration: 0.14,
            ease: "none",
          },
          idx * 0.11
        );
      });

      tl.fromTo(
        nodeRef.current,
        { scale: 0.88, opacity: 0.65 },
        { scale: 1, opacity: 1, duration: 0.12, ease: "none" },
        0.48
      );

      tl.fromTo(
        labelRef.current,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: 0.14, ease: "none" },
        0.58
      );

      tl.fromTo(
        chipRef.current,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.14, ease: "none" },
        0.70
      );

      tl.fromTo(
        passportRef.current,
        { opacity: 0.55, y: 12 },
        { opacity: 1, y: 0, duration: 0.22, ease: "none" },
        0.78
      );

      if (footerLine) {
        gsap.to(footerLine, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: footerLine,
            start: "top 90%",
            end: "top 45%",
            scrub: true,
          },
        });
      }
    },
    { scope: pageRef, dependencies: [prefersReduced] }
  );

  useEffect(() => {
    const root = pageRef.current;
    if (!root || prefersReduced) return;
    const sections = Array.from(root.querySelectorAll("section")).slice(1);
    sections.forEach((sec, idx) =>
      sec.classList.add(idx % 2 === 0 ? "reveal-from-right" : "reveal-from-left")
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
          } else {
            entry.target.classList.remove("is-visible");
          }
        });
      },
      { threshold: 0.52 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [prefersReduced]);

  return (
    <div ref={pageRef} className="font-landing min-h-screen bg-ivory text-ink selection:bg-zari/30">
      {/* 1. NAV */}
      <header className="sticky top-0 z-40 border-b border-border-dark bg-midnight/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-3">
          <Link to="/" className="sutra-focus rounded-lg">
            <BrandLogo variant="lockup" height={28} />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-ivory/80">
            <a href="#platform" className="hover:text-ivory transition-colors">
              Platform
            </a>
            <a href="#hero-diagram" className="hover:text-ivory transition-colors">
              Cargo Passport
            </a>
            <a href="#directory-preview" className="hover:text-ivory transition-colors">
              Partner directory
            </a>
            <a href="#integrations" className="hover:text-ivory transition-colors">
              Integrations
            </a>
            <a href="#how-it-works" className="hover:text-ivory transition-colors">
              How it works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/app"
              className="sutra-focus rounded-lg px-3 py-1.5 text-sm font-medium text-ivory/85 hover:text-ivory transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/app"
              className="sutra-press sutra-focus rounded-xl bg-zari px-4 py-2 text-sm font-bold text-ink hover:bg-[#f9c75d]"
            >
              Start a shipment
            </Link>
          </div>
        </div>
      </header>

      {/* 2 & 3. HERO + PINNED THREAD DIAGRAM */}
      <section className="bg-midnight-grid text-ivory pt-12 pb-16 md:pt-16 md:pb-24 overflow-x-clip">
        <div className="mx-auto max-w-[1240px] px-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7">
              <h1 className="font-display text-[3.25rem] sm:text-[4.25rem] lg:text-[4.85rem] leading-[0.98] tracking-[-0.02em] text-ivory">
                Five companies<span className="text-zari">.</span>
                <br />
                One record<span className="text-zari">.</span>
                <br />
                Zero chasing<span className="text-zari">.</span>
              </h1>
            </div>

            <div className="lg:col-span-5">
              <p className="text-base sm:text-lg leading-relaxed text-ivory/80 max-w-[44ch]">
                Sutra gives exporters, truckers, warehouses, customs agents and forwarders
                one shared shipment record, and meets each of them in the tool they
                already use.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate("/app")}
                  className="sutra-press sutra-focus inline-flex items-center gap-2.5 rounded-xl bg-zari px-5 py-3 text-sm font-bold text-ink shadow-[0_8px_28px_rgba(247,185,62,0.28)] hover:bg-[#f9c75d]"
                >
                  Open the demo shipment
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTourOpen(true)}
                  className="sutra-press sutra-focus inline-flex items-center gap-2 rounded-xl border border-ivory/20 bg-ink/80 px-4 py-3 text-sm font-semibold text-ivory hover:border-ivory/40"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  3-minute tour
                </button>
              </div>
              <p className="mt-3 text-xs text-muted-dark">
                No new app for your partners. No migration.
              </p>
            </div>
          </div>

          {/* 3. PINNED HERO DIAGRAM */}
          <div id="hero-diagram" ref={pinSectionRef} className="mt-12 md:mt-14">
            <div className="relative rounded-2xl border border-ivory/10 bg-ink/55 p-4 sm:p-6 lg:p-8 backdrop-blur-sm">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Left + Center SVG area */}
                <div className="lg:col-span-7 relative">
                  <div className="relative w-full sm:h-[392px] flex flex-col justify-center">
                    {/* Left 5 Input Cards */}
                    <div className="relative z-10 w-full sm:w-[238px] flex flex-col gap-[12px]">
                      {HERO_INPUTS.map((inp) => {
                        const Icon = inp.icon;
                        return (
                          <div
                            key={inp.id}
                            className="flex h-[60px] items-center gap-3 rounded-xl border border-ivory/12 bg-ink-elevated/95 px-3.5 shadow-sm"
                          >
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${inp.accent}1A`,
                                color: inp.accent,
                              }}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ivory truncate">
                                {inp.title}
                              </p>
                              <p className="font-mono text-[10.5px] text-muted-dark truncate">
                                {inp.subtitle}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Horizontal SVG Threads converging into the ring node */}
                    <svg
                      viewBox="0 0 640 392"
                      className="hidden sm:block absolute inset-0 h-full w-full pointer-events-none"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id="hero-thread-gold"
                          x1="230"
                          y1="52"
                          x2="580"
                          y2="196"
                          gradientUnits="userSpaceOnUse"
                        >
                          <stop offset="0%" stopColor="#FFE9B5" />
                          <stop offset="50%" stopColor="#F7B93E" />
                          <stop offset="100%" stopColor="#E2802A" />
                        </linearGradient>
                      </defs>

                      {/* Faint guide tracks */}
                      {THREAD_PATHS.map((d, i) => (
                        <path
                          key={`guide-${i}`}
                          d={d}
                          fill="none"
                          stroke="rgba(247, 185, 62, 0.14)"
                          strokeWidth="1.5"
                        />
                      ))}
                      <line
                        x1="484"
                        y1="196"
                        x2="632"
                        y2="196"
                        stroke="rgba(247, 185, 62, 0.18)"
                        strokeWidth="1.5"
                      />

                      {/* Scrubbed Gold Threads */}
                      {THREAD_PATHS.map((d, i) => (
                        <path
                          key={`gold-${i}`}
                          ref={(el) => {
                            threadRefs.current[i] = el;
                          }}
                          d={d}
                          fill="none"
                          stroke="url(#hero-thread-gold)"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      ))}

                      {/* Connector from ring node into SHP-1001 passport */}
                      <path
                        ref={(el) => {
                          threadRefs.current[5] = el;
                        }}
                        d="M 488 196 L 638 196"
                        fill="none"
                        stroke="url(#hero-thread-gold)"
                        strokeWidth="2.4"
                      />

                      {/* The Sutra Ring Node (same geometry as logo bottom ring) */}
                      <g ref={nodeRef} transform="translate(472, 196)">
                        <circle cx="0" cy="0" r="14" fill="#070B16" />
                        <circle
                          cx="0"
                          cy="0"
                          r="11.5"
                          fill="none"
                          stroke="url(#hero-thread-gold)"
                          strokeWidth="3.4"
                        />
                        <circle cx="0" cy="0" r="4.2" fill="url(#hero-thread-gold)" />
                      </g>
                    </svg>

                    {/* Label: 5 inputs -> 1 record */}
                    <div
                      ref={labelRef}
                      className="hidden sm:inline-flex items-center gap-1.5 absolute left-[63%] top-[34%] -translate-x-1/2 rounded-full border border-zari/30 bg-ink px-3 py-1 font-mono text-[11px] font-medium text-zari-bright shadow-md"
                    >
                      5 inputs → 1 record
                    </div>

                    {/* Chip: Drivers see no prices */}
                    <div
                      ref={chipRef}
                      className="hidden sm:flex items-center gap-2.5 absolute left-[65%] top-[63%] -translate-x-1/2 rounded-xl border border-border-light bg-ivory px-3.5 py-2 text-ink shadow-xl"
                    >
                      <Lock className="h-3.5 w-3.5 text-ink shrink-0" />
                      <div>
                        <p className="text-[11px] font-bold leading-tight">
                          Drivers see no prices
                        </p>
                        <p className="text-[10px] text-muted-light">
                          Price-free transport extract
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Cargo Passport SHP-1001 */}
                <div className="lg:col-span-5 relative">
                  <div
                    ref={passportRef}
                    onClick={() => navigate("/app/shipments/SHP-1001")}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        navigate("/app/shipments/SHP-1001");
                      }
                    }}
                    className="sutra-focus cursor-pointer group relative rounded-2xl border border-ivory/15 bg-ink-elevated/95 p-5 shadow-2xl transition-colors hover:border-zari/45"
                  >
                    {/* Sighted pill */}
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-ivory px-3 py-1 text-[11px] font-semibold text-ink shadow-md lg:absolute lg:-top-3.5 lg:right-4 mb-3 lg:mb-0">
                      <Eye className="h-3.5 w-3.5 text-verified" />
                      Sighted by Meera · 09:42
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-muted-dark">Cargo Passport</p>
                        <h2 className="font-mono text-2xl font-bold text-ivory tracking-tight">
                          SHP-1001
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-verified/30 bg-verified/10 px-2.5 py-1 text-[11px] font-semibold text-verified">
                        <span className="h-1.5 w-1.5 rounded-full bg-verified" />
                        One live version
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-semibold text-ivory">Nhava Sheva</p>
                        <p className="font-mono text-[11px] text-muted-dark">INNSA</p>
                      </div>
                      <div className="flex-1 flex items-center gap-2 px-1">
                        <span className="h-px flex-1 border-t border-dashed border-ivory/25" />
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zari/15 text-zari">
                          <Truck className="h-3.5 w-3.5" />
                        </span>
                        <span className="h-px flex-1 border-t border-dashed border-ivory/25" />
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-ivory">Jebel Ali</p>
                        <p className="font-mono text-[11px] text-muted-dark">AEJEA</p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-muted-dark">
                      ABC Textiles · FOB · 1,000 cotton T-shirts · 20 cartons · 250 kg
                    </p>

                    {/* Five companies AT WR SS GC MF */}
                    <div className="mt-4 grid grid-cols-5 gap-1.5 text-center">
                      {[
                        { code: "AT", name: "ABC Textiles", role: "Exporter", bg: "#F7B93E", ok: true },
                        { code: "WR", name: "Western Road", role: "Transporter", bg: "#3DDBC0", ok: true },
                        { code: "SS", name: "SafeStore CFS", role: "Warehouse", bg: "#3DDBC0", ok: true },
                        { code: "GC", name: "Global Customs", role: "Customs agent", bg: "#7C6CFF", ok: false },
                        { code: "MF", name: "Mumbai Freight", role: "Forwarder", bg: "#3B6CE2", ok: "lock" },
                      ].map((p) => (
                        <div key={p.code} className="flex flex-col items-center">
                          <div className="relative">
                            <span
                              className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-ink"
                              style={{ backgroundColor: p.bg, color: p.code === "GC" || p.code === "MF" ? "#F7F2E8" : "#070B16" }}
                            >
                              {p.code}
                            </span>
                            {p.ok === true && (
                              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-verified text-ink">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            {p.ok === false && (
                              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-zari text-ink">
                                <Clock className="h-2.5 w-2.5 stroke-[2.5]" />
                              </span>
                            )}
                            {p.ok === "lock" && (
                              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-ivory text-ink">
                                <Lock className="h-2 w-2" />
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[10px] font-semibold text-ivory leading-tight truncate w-full">
                            {p.name}
                          </p>
                          <p className="text-[9px] text-muted-dark leading-tight truncate w-full">
                            {p.role}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 rounded-xl border border-ivory/10 bg-midnight/70 px-3 py-2 text-xs text-ivory/85">
                      <span className="font-mono text-zari mr-1.5">⇄</span>
                      Waiting for Global Customs to accept the baton with evidence
                    </div>

                    {/* Milestone line */}
                    <div className="mt-4">
                      <div className="relative flex items-center justify-between">
                        <span className="absolute left-2 right-2 top-1/2 h-[2px] -translate-y-1/2 bg-ivory/15" />
                        <span className="absolute left-2 w-[55%] top-1/2 h-[2px] -translate-y-1/2 bg-zari" />
                        {[true, true, true, false, false].map((done, idx) => (
                          <span
                            key={idx}
                            className={`relative z-10 h-2.5 w-2.5 rounded-full border ${
                              idx === 2
                                ? "border-zari bg-zari ring-4 ring-zari/20"
                                : done
                                ? "border-zari bg-zari"
                                : "border-ivory/25 bg-ink"
                            }`}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10.5px]">
                        <span className="text-muted-dark">Quotes requested</span>
                        <span className="font-semibold text-zari">Now: received at CFS</span>
                        <span className="text-muted-dark">Delivered</span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-ivory/10 bg-midnight/60 px-3 py-2">
                        <p className="text-[10.5px] text-muted-dark">CFS gate cut-off</p>
                        <p className="font-mono text-sm font-bold text-ivory">2d 05h left</p>
                      </div>
                      <div className="rounded-xl border border-ivory/10 bg-midnight/60 px-3 py-2">
                        <p className="text-[10.5px] text-muted-dark">Chase messages sent</p>
                        <p className="font-mono text-sm font-bold text-verified">0</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. LIGHT SECTION: Today, the exporter is the API. */}
      <section id="platform" className="bg-white py-20 md:py-24 border-b border-border-light">
        <div className="mx-auto max-w-[1160px] px-5">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.45 }}
            className="max-w-[600px]"
          >
            <h2 className="font-display text-4xl sm:text-5xl text-ink leading-[1.04]">
              Today, the exporter is the API.
            </h2>
            <p className="mt-4 text-base text-muted-light leading-relaxed">
              One FOB shipment out of Pune touches five companies, and each keeps its
              own copy: a WhatsApp thread, a spreadsheet, a PDF in someone’s inbox. So
              the exporter becomes the integration.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Without Sutra */}
            <div className="lg:col-span-6 rounded-2xl border border-border-light bg-light-grid p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-full border border-border-light bg-white px-3 py-1 text-xs font-semibold text-ink">
                  Without Sutra
                </span>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border-light bg-white p-3.5 shadow-xs -rotate-1">
                    <p className="text-xs font-semibold text-ink">Truck kab pahunchega?</p>
                    <p className="mt-1 text-[11px] text-muted-light">WhatsApp · 11:48 pm</p>
                  </div>
                  <div className="rounded-xl border border-border-light bg-white p-3.5 shadow-xs rotate-1 sm:mt-3">
                    <p className="text-xs font-semibold text-ink">
                      Re: Re: Fwd: Packing list v3_final
                    </p>
                    <p className="mt-1 text-[11px] text-muted-light">Gmail · 6 replies</p>
                  </div>
                  <div className="rounded-xl border border-border-light bg-white p-3.5 shadow-xs rotate-1">
                    <p className="font-mono text-xs font-semibold text-ink">
                      Shipments_FINAL_new (2).xlsx
                    </p>
                    <p className="mt-1 text-[11px] text-muted-light">
                      Excel · edited by 3 people
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-light bg-white p-3.5 shadow-xs -rotate-1 sm:mt-2">
                    <p className="text-xs font-semibold text-ink">
                      Missed call · Ramesh (driver)
                    </p>
                    <p className="mt-1 text-[11px] text-muted-light">3 missed calls</p>
                  </div>
                  <div className="rounded-xl border border-border-light bg-white p-3.5 shadow-xs -rotate-1">
                    <p className="text-xs font-semibold text-ink">
                      Cut-off kab hai? Pls confirm
                    </p>
                    <p className="mt-1 text-[11px] text-muted-light">WhatsApp · unread</p>
                  </div>
                  <div className="rounded-xl border border-conflict/35 bg-[#FFF2F0] p-3.5 shadow-xs rotate-1">
                    <p className="text-xs font-bold text-[#B93829]">
                      Invoice 4,850 vs Shipping bill 4,580
                    </p>
                    <p className="mt-1 text-[11px] text-[#B93829]/80">
                      Nobody has noticed yet
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-center">
                <div className="inline-flex items-center gap-2.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-ivory shadow-md">
                  <span className="rounded-full bg-zari px-2 py-0.5 text-[10px] font-bold text-ink">
                    You
                  </span>
                  The exporter: re-typing, forwarding, chasing
                </div>
              </div>
            </div>

            {/* With Sutra */}
            <div className="lg:col-span-6 rounded-2xl bg-midnight-grid p-5 sm:p-7 text-ivory flex flex-col justify-between border border-ivory/10">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-zari px-3 py-1 text-xs font-bold text-ink">
                  With Sutra
                </span>
              </div>

              <div className="my-6 text-center">
                <p className="text-xs text-muted-dark">One shared record</p>
                <h3 className="mt-1 font-mono text-4xl font-bold tracking-tight text-ivory">
                  SHP-1001
                </h3>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-verified/30 bg-verified/10 px-3 py-1 text-xs font-medium text-verified">
                  <span className="h-1.5 w-1.5 rounded-full bg-verified" />
                  Everyone sees the same truth
                </span>

                {/* Gold ring node branching down to 5 companies */}
                <svg
                  viewBox="0 0 460 110"
                  className="mx-auto mt-4 w-full max-w-[440px]"
                  aria-hidden="true"
                >
                  <path d="M230 22 C 160 40, 80 65, 46 98" stroke="#F7B93E" strokeWidth="1.6" fill="none" opacity="0.7" />
                  <path d="M230 22 C 185 45, 155 70, 138 98" stroke="#F7B93E" strokeWidth="1.6" fill="none" opacity="0.7" />
                  <path d="M230 22 L 230 98" stroke="#F7B93E" strokeWidth="1.6" fill="none" opacity="0.7" />
                  <path d="M230 22 C 275 45, 305 70, 322 98" stroke="#F7B93E" strokeWidth="1.6" fill="none" opacity="0.7" />
                  <path d="M230 22 C 300 40, 380 65, 414 98" stroke="#F7B93E" strokeWidth="1.6" fill="none" opacity="0.7" />
                  <circle cx="230" cy="18" r="8" fill="#070B16" stroke="#F7B93E" strokeWidth="2.5" />
                  <circle cx="230" cy="18" r="2.8" fill="#F7B93E" />
                </svg>

                <div className="grid grid-cols-5 gap-2 text-center">
                  {[
                    { code: "AT", name: "ABC Textiles", role: "Exporter", bg: "#F7B93E" },
                    { code: "WR", name: "Western Road", role: "Transporter", bg: "#3DDBC0" },
                    { code: "SS", name: "SafeStore", role: "Warehouse", bg: "#3DDBC0" },
                    { code: "GC", name: "Global Customs", role: "Customs agent", bg: "#7C6CFF" },
                    { code: "MF", name: "Mumbai Freight", role: "Forwarder", bg: "#FFE9B5" },
                  ].map((c) => (
                    <div key={c.code} className="flex flex-col items-center">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                        style={{
                          backgroundColor: c.bg,
                          color: c.code === "GC" ? "#F7F2E8" : "#070B16",
                        }}
                      >
                        {c.code}
                      </span>
                      <p className="mt-1.5 text-[11px] font-semibold text-ivory truncate w-full">
                        {c.name}
                      </p>
                      <p className="text-[10px] text-muted-dark">{c.role}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: "Re-typing",
                desc: "The same invoice number, keyed into five different systems.",
              },
              {
                title: "Forwarding",
                desc: "Screenshots of screenshots, sent to whoever asks next.",
              },
              {
                title: "Chasing",
                desc: "Any update? Asked at 11 pm, answered at 9 am.",
              },
            ].map((item) => (
              <div key={item.title} className="border-t border-ink/15 pt-4">
                <h3 className="text-base font-bold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-light">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. LIGHT SECTION: Your partners don't switch. Sutra bends. */}
      <section id="integrations" className="bg-ivory-surface py-20 md:py-24 border-b border-border-light">
        <div className="mx-auto max-w-[1160px] px-5">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.45 }}
            className="max-w-[580px]"
          >
            <h2 className="font-display text-4xl sm:text-5xl text-ink leading-[1.04]">
              Your partners don’t switch. Sutra bends.
            </h2>
            <p className="mt-4 text-base text-muted-light">
              Each company picks the door that fits how it already works. All three land
              in the same shipment record.
            </p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Door 1: Connect a system */}
            <div className="rounded-2xl border border-border-light bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lens/12 text-lens">
                    <Webhook className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Connect a system</h3>
                    <p className="text-xs text-muted-light">
                      For forwarders and enterprise logistics providers
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-ink p-4 text-ivory font-mono text-[11px] leading-relaxed">
                  <div className="flex items-center justify-between text-[10px] text-muted-dark pb-2 border-b border-ivory/10">
                    <span>POST /hooks/logi-sys</span>
                    <span className="rounded-full bg-verified/15 px-2 py-0.5 text-verified">
                      200 OK
                    </span>
                  </div>
                  <pre className="mt-2.5 overflow-x-auto text-ivory/90">
{`{
  "job_no": "SHP-1001",
  "event": "LEO_GRANTED",
  "cartons": 18,
  "idempotency_key": "ls-8841"
}`}
                  </pre>
                  <div className="mt-3 rounded-lg bg-midnight/70 px-3 py-2 text-[10.5px] text-muted-dark font-sans">
                    Sent again by mistake? Ignored, no duplicates.
                  </div>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-xs text-muted-light">
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  Works with Softlink Logi-Sys, CSV and any webhook.
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  Safe to retry: every message has an idempotency key.
                </li>
              </ul>
            </div>

            {/* Door 2: Reply where you are */}
            <div className="rounded-2xl border border-border-light bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-verified/15 text-[#0E7A69]">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Reply where you are</h3>
                    <p className="text-xs text-muted-light">
                      For transporters, customs agents and warehouses
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border-light bg-[#F3F6FA] p-3.5 space-y-2.5">
                  <div className="rounded-lg bg-[#DCF8E6] px-3 py-2 text-xs text-ink">
                    <p className="text-[10px] font-semibold text-[#0B6D5E]">
                      Ramesh · Western Road
                    </p>
                    <p className="font-mono text-[11px] mt-0.5">
                      leo granted, stuffed 18 ✓
                    </p>
                  </div>
                  <div className="rounded-lg bg-white border border-border-light px-3 py-2 font-mono text-[11px] text-ink">
                    truck gate-in 4:10
                  </div>
                  <div className="rounded-xl bg-ink p-3 text-ivory">
                    <p className="flex items-center gap-1.5 text-[10.5px] text-muted-dark">
                      <Sparkles className="h-3 w-3 text-zari" />
                      Sutra read this as
                    </p>
                    <p className="mt-1 text-xs font-bold">
                      Customs cleared (LEO) · 18 cartons
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHinglishConfirmed(true);
                          pushToast({
                            tone: "verified",
                            title: "WhatsApp update confirmed",
                            detail: "Customs cleared (LEO) · 18 cartons saved to SHP-1001.",
                          });
                        }}
                        className="sutra-press rounded-lg bg-zari px-3 py-1 text-[11px] font-bold text-ink"
                      >
                        {hinglishConfirmed ? "Confirmed ✓" : "Confirm"}
                      </button>
                      <span className="rounded-lg border border-ivory/20 px-2.5 py-1 text-[11px] text-ivory/80">
                        Edit
                      </span>
                      <span className="ml-auto rounded-full bg-conflict/20 px-2 py-0.5 text-[10px] font-semibold text-conflict">
                        2 short of 20
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <ul className="mt-4 space-y-2 text-xs text-muted-light">
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  WhatsApp, Gmail or Excel. Hinglish shorthand is understood.
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  Nothing is saved until the sender taps Confirm.
                </li>
              </ul>
            </div>

            {/* Door 3: Tap a link */}
            <div className="rounded-2xl border border-border-light bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zari/20 text-[#9B6B08]">
                    <Link2 className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Tap a link</h3>
                    <p className="text-xs text-muted-light">For drivers and buyers</p>
                  </div>
                </div>

                <Link
                  to="/g/demo"
                  className="mt-4 block rounded-xl bg-[#FDE7B0]/70 p-4 hover:bg-[#FDE7B0] transition-colors"
                >
                  <div className="grid grid-cols-3 gap-2 text-center py-6">
                    {[
                      { icon: Truck, label: "Tap 1: vehicle number" },
                      { icon: FileText, label: "Tap 2: count cartons" },
                      { icon: Check, label: "Tap 3: hand over" },
                    ].map((step) => {
                      const SIcon = step.icon;
                      return (
                        <div key={step.label} className="flex flex-col items-center">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-zari">
                            <SIcon className="h-4 w-4" />
                          </span>
                          <p className="mt-2 text-[10.5px] font-semibold text-ink leading-snug">
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 rounded-lg bg-white/90 px-3 py-1.5 text-center text-[11px] font-medium text-ink">
                    Offline? Saved and sent later
                  </div>
                </Link>
              </div>

              <ul className="mt-4 space-y-2 text-xs text-muted-light">
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  No login, no app. A magic link opens the one task they need.
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-verified shrink-0 mt-0.5" />
                  Works offline and syncs when the signal returns.
                </li>
              </ul>
            </div>
          </div>

          {/* Dark Banner: Learns your format once. Free after that. */}
          <div className="mt-7 rounded-2xl bg-midnight px-6 py-5 text-ivory flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
            <div className="max-w-[300px]">
              <h3 className="text-lg font-bold leading-snug">
                Learns your format once. Free after that.
              </h3>
              <p className="mt-1 text-xs text-muted-dark">
                The first sheet or message is read by a local model. From then on a plain
                rule does the work.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                ["Job No", "Shipment"],
                ["POL", "Port of loading"],
                ["leo granted", "Customs cleared"],
                ["stuffed", "Loaded at CFS"],
              ].map(([from, to]) => (
                <span
                  key={from}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-ivory/15 bg-ink px-3 py-1.5 text-xs"
                >
                  <span className="font-mono text-muted-dark">{from}</span>
                  <span className="text-zari">→</span>
                  <span className="font-semibold text-ivory">{to}</span>
                </span>
              ))}
            </div>

            <div className="lg:text-right shrink-0">
              <p className="font-mono text-3xl font-bold text-zari tabular-nums">$0.000</p>
              <p className="text-[11px] text-muted-dark">
                per parse, from the second time
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. DARK SECTION: One shipment. Four honest views. */}
      <section className="bg-midnight-grid text-ivory py-20 md:py-24">
        <div className="mx-auto max-w-[1160px] px-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <h2 className="font-display text-4xl sm:text-5xl leading-[1.04]">
                One shipment. Four honest views.
              </h2>
              <p className="mt-4 text-base text-ivory/75 max-w-[54ch]">
                Each company sees only what it needs. The server removes the rest before
                anything is sent, so a hidden price is never on the driver’s phone at
                all.
              </p>

              <Tabs.Root
                value={activeLens}
                onValueChange={(v) => setActiveLens(v as LandingLens)}
                className="mt-6"
              >
                <Tabs.List className="flex flex-wrap gap-2">
                  {[
                    { id: "exporter", label: "Exporter" },
                    { id: "transporter", label: "Transporter phone" },
                    { id: "customs_broker", label: "Customs agent" },
                    { id: "buyer_guest", label: "Buyer view" },
                  ].map((tab) => (
                    <Tabs.Trigger
                      key={tab.id}
                      value={tab.id}
                      className="sutra-press sutra-focus rounded-xl border border-ivory/15 bg-ink px-4 py-2 text-xs font-semibold text-ivory/80 data-[state=active]:border-zari data-[state=active]:bg-zari data-[state=active]:text-ink"
                    >
                      {tab.label}
                    </Tabs.Trigger>
                  ))}
                </Tabs.List>
              </Tabs.Root>

              {/* Permission matrix table */}
              <div className="mt-6 rounded-2xl border border-ivory/12 bg-ink/85 p-4 sm:p-5 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[480px]">
                  <thead>
                    <tr className="border-b border-ivory/10 text-[11px] text-muted-dark">
                      <th className="py-2 pr-3 font-medium">Field</th>
                      {(
                        [
                          { id: "exporter", code: "AT", label: "Exporter", bg: "#F7B93E" },
                          { id: "transporter", code: "WR", label: "Transporter", bg: "#3DDBC0" },
                          { id: "customs_broker", code: "GC", label: "Customs agent", bg: "#7C6CFF" },
                          { id: "buyer_guest", code: "AN", label: "Buyer", bg: "#FFE9B5" },
                        ] as const
                      ).map((col) => {
                        const isColActive = activeLens === col.id;
                        return (
                          <th
                            key={col.id}
                            className={`py-2 px-2 text-center font-medium transition-colors ${
                              isColActive ? "text-zari bg-zari/8 rounded-t-lg" : ""
                            }`}
                          >
                            <span
                              className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold"
                              style={{
                                backgroundColor: col.bg,
                                color: col.id === "customs_broker" ? "#F7F2E8" : "#070B16",
                              }}
                            >
                              {col.code}
                            </span>
                            {col.label}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ivory/8 text-xs">
                    {PERMISSION_ROWS.map((row) => (
                      <tr key={row.label}>
                        <td className="py-3 pr-3 text-ivory/90 font-medium">
                          {row.label}
                        </td>
                        {(
                          ["exporter", "transporter", "customs_broker", "buyer_guest"] as const
                        ).map((role) => {
                          const allowed = row.access[role];
                          const isColActive = activeLens === role;
                          return (
                            <td
                              key={role}
                              className={`py-3 px-2 text-center ${
                                isColActive ? "bg-zari/8" : ""
                              }`}
                            >
                              {allowed ? (
                                <span className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-verified/15 text-verified">
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span
                                  aria-label="Locked"
                                  className="mx-auto flex h-6 w-12 items-center justify-center rounded-full bg-redacted-stripe-dark text-muted-dark border border-ivory/10"
                                >
                                  <Lock className="h-3 w-3" />
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Phone frame */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-[330px] rounded-[2.25rem] border-[3px] border-lens/45 bg-[#F8F9FC] p-5 text-ink shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between text-[11px] font-semibold text-muted-light">
                  <span className="font-mono">9:41</span>
                  <span className="rounded-full bg-lens/12 px-2.5 py-0.5 text-lens font-semibold">
                    {activeLens === "transporter"
                      ? "Transporter lens"
                      : activeLens === "exporter"
                      ? "Exporter lens"
                      : activeLens === "customs_broker"
                      ? "Customs lens"
                      : "Buyer lens"}
                  </span>
                </div>

                <div className="mt-4">
                  <h3 className="text-xl font-bold leading-tight text-ink">
                    {activeLens === "buyer_guest"
                      ? "Nhava Sheva to Jebel Ali"
                      : "Pickup: Pune to Nhava Sheva"}
                  </h3>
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

                  {activeLens === "transporter" || activeLens === "buyer_guest" ? (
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
                  ) : (
                    <div className="rounded-xl border border-verified/35 bg-verified/10 p-3.5">
                      <p className="text-[11px] text-muted-light">Invoice value</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-ink">
                        USD 4,850.00
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  to={activeLens === "buyer_guest" ? "/c/demo" : "/g/demo"}
                  className="sutra-press mt-5 flex w-full items-center justify-center rounded-xl bg-zari py-3 text-xs font-bold text-ink hover:bg-[#f9c75d]"
                >
                  {activeLens === "buyer_guest"
                    ? "Open buyer milestone view"
                    : "Start the 3-tap pickup"}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. LIGHT SECTION: Find the specialist, not just a broker. */}
      <section id="directory-preview" className="bg-ivory-surface py-20 md:py-24 border-b border-border-light">
        <div className="mx-auto max-w-[1160px] px-5">
          <div className="max-w-[600px]">
            <h2 className="font-display text-4xl sm:text-5xl text-ink leading-[1.04]">
              Find the specialist, not just a broker.
            </h2>
            <p className="mt-4 text-base text-muted-light">
              Ask in plain language. Sutra works out what you mean, then strict rules
              decide who actually qualifies for your lane, your cargo and your
              certifications.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-border-light bg-white p-2 sm:p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-xs">
            <div className="flex items-center gap-2.5 px-3 py-2 flex-1">
              <Sparkles className="h-4 w-4 text-zari shrink-0" />
              <span className="text-sm text-ink">
                A reliable customs agent for fresh mangoes out of JNPT, with no surprise
                charges
              </span>
            </div>
            <Link
              to="/app/directory"
              className="sutra-press inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-ink-elevated"
            >
              <Search className="h-3.5 w-3.5" />
              Find partners
            </Link>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-light mr-1">What Sutra understood</span>
            {[
              "Customs agent",
              "HS 08 · fresh fruit · APEDA",
              "Nhava Sheva (INNSA)",
              "Surprise charges under 2%",
            ].map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-border-light bg-white px-3 py-1 font-medium text-ink"
              >
                {chip}
              </span>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                initials: "KC",
                bg: "#3DDBC0",
                name: "Konkan Customs Desk",
                sub: "Customs agent · Nhava Sheva",
                selected: true,
                bullets: [
                  "64 verified clearances under HS 0804 at JNPT",
                  "Handles APEDA perishables paperwork",
                ],
                onTime: "96%",
                variance: "+1.2%",
                varianceGood: true,
                detention: "5 days",
                certs: ["APEDA", "AEO"],
              },
              {
                initials: "GC",
                bg: "#7C6CFF",
                name: "Global Customs Assist",
                sub: "Customs agent · Mumbai",
                selected: true,
                bullets: [
                  "41 verified clearances under HS 0804 at JNPT",
                  "Cold-chain cargo cleared within 6 hours",
                ],
                onTime: "93%",
                variance: "+1.8%",
                varianceGood: true,
                detention: "4 days",
                certs: ["APEDA"],
              },
              {
                initials: "SC",
                bg: "#FDE7B0",
                name: "Sagar Clearing House",
                sub: "Customs agent · Nhava Sheva",
                selected: false,
                ruledOut: true,
                bullets: ["18 clearances under HS 0804 at JNPT"],
                onTime: "88%",
                variance: "+6.4%",
                varianceGood: false,
                detention: "2 days",
                certs: ["AEO"],
              },
            ].map((card) => (
              <div
                key={card.name}
                className={`rounded-2xl p-5 transition-all ${
                  card.selected
                    ? "border-2 border-ink bg-white shadow-sm"
                    : "border border-border-light bg-white/70 opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundColor: card.bg,
                        color: card.initials === "GC" ? "#F7F2E8" : "#070B16",
                      }}
                    >
                      {card.initials}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-ink">{card.name}</h3>
                      <p className="text-[11px] text-muted-light">{card.sub}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-light">
                    Compare
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        card.selected
                          ? "border-ink bg-ink text-ivory"
                          : "border-border-light bg-white"
                      }`}
                    >
                      {card.selected && <Check className="h-3 w-3" />}
                    </span>
                  </span>
                </div>

                <div className="mt-3.5 space-y-1.5">
                  {card.bullets.map((b) => (
                    <div
                      key={b}
                      className="rounded-lg bg-[#FDF6E7] px-2.5 py-1.5 text-[11px] font-medium text-ink"
                    >
                      ✦ {b}
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-border-light">
                  <div>
                    <p className="text-[10px] text-muted-light">On time</p>
                    <p className="font-mono text-base font-bold text-ink">{card.onTime}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-light">Quote vs invoice</p>
                    <p
                      className={`font-mono text-base font-bold ${
                        card.varianceGood ? "text-[#0B8A75]" : "text-conflict"
                      }`}
                    >
                      {card.variance}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-light">Free detention</p>
                    <p className="font-mono text-base font-bold text-ink">
                      {card.detention}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {card.certs.map((c) => (
                    <span
                      key={c}
                      className="rounded-md bg-verified/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#0B6D5E]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-light">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lens/12 px-3 py-1 font-semibold text-lens">
                <Cpu className="h-3.5 w-3.5" />
                AI understands. Rules decide.
              </span>
              <span>
                Sagar Clearing House was ruled out: too few HS 08 clearances and quotes
                drift above 6%.
              </span>
            </div>

            <div className="inline-flex items-center gap-3 self-start md:self-auto rounded-2xl bg-ink px-4 py-2 text-ivory">
              <span className="text-xs font-semibold">2 partners selected</span>
              <Link
                to="/app/quotes"
                className="sutra-press inline-flex items-center gap-1.5 rounded-xl bg-zari px-3.5 py-1.5 text-xs font-bold text-ink"
              >
                Compare side by side
              </Link>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-muted-light">
            Sample data for design purposes.
          </p>
        </div>
      </section>

      {/* 8. LIGHT SECTION: Catch the typo before customs does. */}
      <section className="bg-white py-20 md:py-24 border-b border-border-light">
        <div className="mx-auto max-w-[1160px] px-5">
          <div className="max-w-[580px]">
            <h2 className="font-display text-4xl sm:text-5xl text-ink leading-[1.04]">
              Catch the typo before customs does.
            </h2>
            <p className="mt-4 text-base text-muted-light">
              Sutra compares your invoice, packing list and shipping bill with simple
              arithmetic, so a mismatch shows up in milliseconds instead of at the port.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Pre-customs check */}
            <div className="lg:col-span-7 rounded-2xl border border-border-light bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-border-light">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-zari">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-ink">Pre-customs check</h3>
                    <p className="text-[11px] text-muted-light">
                      Plain arithmetic, no AI · ran in 4 ms
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#FFF0EE] px-3 py-1 text-[11px] font-semibold text-[#C94435]">
                  {meeraCorrected ? "5 of 5 checks passed" : "1 of 5 checks failed"}
                </span>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px] text-muted-light border-b border-border-light">
                      <th className="py-2 font-medium">Check</th>
                      <th className="py-2 font-medium">Invoice</th>
                      <th className="py-2 font-medium">Packing list</th>
                      <th className="py-2 font-medium">Shipping bill</th>
                      <th className="py-2 text-right font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light/60">
                    <tr>
                      <td className="py-2.5 font-semibold text-ink">Gross ≥ net weight</td>
                      <td className="py-2.5 font-mono">250 kg gross</td>
                      <td className="py-2.5 font-mono">238 kg net</td>
                      <td className="py-2.5 font-mono">250 kg gross</td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B6D5E]">
                          ✓ Match
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-semibold text-ink">Carton count</td>
                      <td className="py-2.5 font-mono">20</td>
                      <td className="py-2.5 font-mono">20</td>
                      <td className="py-2.5 font-mono">20</td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B6D5E]">
                          ✓ Match
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-semibold text-ink">HS code</td>
                      <td className="py-2.5 font-mono">61091000</td>
                      <td className="py-2.5 font-mono">61091000</td>
                      <td className="py-2.5 font-mono">61091000</td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B6D5E]">
                          ✓ Match
                        </span>
                      </td>
                    </tr>
                    <tr className={meeraCorrected ? "" : "bg-[#FFF3F1]"}>
                      <td className="py-2.5 font-semibold text-ink">Invoice total</td>
                      <td
                        className={`py-2.5 font-mono font-semibold ${
                          meeraCorrected ? "text-ink" : "text-[#C94435]"
                        }`}
                      >
                        USD 4,850.00
                      </td>
                      <td className="py-2.5 font-mono text-muted-light">—</td>
                      <td
                        className={`py-2.5 font-mono font-semibold ${
                          meeraCorrected ? "text-ink" : "text-[#C94435]"
                        }`}
                      >
                        {meeraCorrected ? "USD 4,850.00" : "USD 4,580.00"}
                      </td>
                      <td className="py-2.5 text-right">
                        {meeraCorrected ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B6D5E]">
                            ✓ Match
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE2DE] px-2.5 py-0.5 text-[11px] font-semibold text-[#C94435]">
                            ▲ Mismatch
                          </span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-semibold text-ink">Currency</td>
                      <td className="py-2.5 font-mono">USD</td>
                      <td className="py-2.5 font-mono">—</td>
                      <td className="py-2.5 font-mono">USD</td>
                      <td className="py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-verified/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B6D5E]">
                          ✓ Match
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-conflict/25 bg-[#FFF6F4] px-4 py-3">
                <p className="text-xs text-ink">
                  {meeraCorrected ? (
                    <span className="font-semibold text-[#0B6D5E]">
                      Correction sent to Meera. Shipping bill now matches USD 4,850.00.
                    </span>
                  ) : (
                    <>
                      <strong>Two digits look swapped.</strong> The difference is USD
                      270.00. Fix the shipping bill before it goes to customs.
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setMeeraCorrected(true)}
                  className="sutra-press shrink-0 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-ivory"
                >
                  {meeraCorrected ? "Sent ✓" : "Ask Meera to correct"}
                </button>
              </div>
            </div>

            {/* Right stack: Quantity conflict + Reverse clock */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-border-light bg-white p-5 shadow-xs">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF0EE] text-[#C94435]">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-ink">Quantity conflict</h3>
                    <p className="text-[11px] text-muted-light">
                      Found automatically at CFS gate-in
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F4F5F8] p-3.5 text-center">
                    <p className="text-[11px] text-muted-light">Picked up · Ramesh</p>
                    <p className="mt-1 font-mono text-3xl font-bold text-ink tabular-nums">
                      20
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-muted-light">
                      cartons · Mon 11:12
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FFE7E4] p-3.5 text-center">
                    <p className="text-[11px] text-[#B93829]">Received · SafeStore</p>
                    <p className="mt-1 font-mono text-3xl font-bold text-[#C94435] tabular-nums">
                      18
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[#B93829]">
                      cartons · Mon 15:40
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-ink px-3.5 py-2.5 text-xs text-ivory flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-zari shrink-0" />
                  <span>
                    <strong>Dispatch frozen.</strong> 2 cartons are unaccounted for.
                  </span>
                </div>

                <div className="mt-3.5 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRecountSent(true)}
                    className="sutra-press flex-1 rounded-xl bg-zari py-2.5 text-xs font-bold text-ink"
                  >
                    {recountSent ? "Recount requested ✓" : "Ask SafeStore to recount"}
                  </button>
                  <Link
                    to="/app/shipments/SHP-1001"
                    className="sutra-press rounded-xl border border-border-light px-4 py-2.5 text-xs font-semibold text-ink hover:bg-ivory"
                  >
                    Raise ticket
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-border-light bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-ink">
                    <Clock className="h-3.5 w-3.5 text-zari" />
                    Reverse cut-off clock
                  </span>
                  <span className="rounded-full bg-lens/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-lens">
                    Holiday-aware · IST
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                    2d 05h
                  </p>
                  <div className="grid grid-cols-3 gap-3 text-[10.5px]">
                    <div>
                      <p className="text-muted-light">Pickup</p>
                      <p className="font-semibold text-ink">Mon 14:00</p>
                    </div>
                    <div>
                      <p className="text-muted-light">Customs filing</p>
                      <p className="font-semibold text-ink">Tue 12:00</p>
                    </div>
                    <div>
                      <p className="text-muted-light">CFS gate closes</p>
                      <p className="font-semibold text-ink">Wed 18:00</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sight receipts strip */}
          <div className="mt-5 rounded-2xl border border-border-light bg-white px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-ink">Sight receipts</h3>
              <p className="text-xs text-muted-light">
                Know who has actually seen a document
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ivory text-ink">
                  <Lock className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-bold text-ink">Private</p>
                  <p className="text-[11px] text-muted-light">You</p>
                </div>
              </div>
              <span className="text-muted-light">›</span>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zari/20 text-[#9B6B08]">
                  <Send className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-bold text-ink">Shared</p>
                  <p className="text-[11px] text-muted-light">
                    {sightRevoked ? "Revoked" : "Shared with Meera · 09:12"}
                  </p>
                </div>
              </div>
              <span className="text-muted-light">›</span>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-verified/15 text-[#0B6D5E]">
                  <Eye className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-bold text-ink">Sighted</p>
                  <p className="text-[11px] text-muted-light">
                    {sightRevoked ? "Access revoked" : "Opened by Meera · 09:42"}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSightRevoked((r) => !r)}
              className="sutra-press self-start lg:self-auto rounded-xl border border-border-light px-4 py-2 text-xs font-semibold text-ink hover:bg-ivory"
            >
              {sightRevoked ? "Restore access" : "Revoke access"}
            </button>
          </div>
        </div>
      </section>

      {/* 9. DARK SECTION: Code first. AI only for messy words. */}
      <section id="how-it-works" className="bg-midnight-grid text-ivory py-20 md:py-24 border-b border-ivory/10">
        <div className="mx-auto max-w-[1160px] px-5">
          <div className="max-w-[560px]">
            <h2 className="font-display text-4xl sm:text-5xl leading-[1.04]">
              Code first. AI only for messy words.
            </h2>
            <p className="mt-4 text-base text-ivory/75">
              Status changes, document checks and matching run on rules. A language
              model is called only when someone types something a rule cannot read, and
              it runs on local hardware.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {[
              {
                title: "Something happens",
                desc: "A reply, a sheet, a webhook, a tap",
                icon: Zap,
                highlight: false,
              },
              {
                title: "Rules and state machine",
                desc: "Checks, matching and math. Always first, always free.",
                icon: ShieldCheck,
                highlight: true,
              },
              {
                title: "Local language model",
                desc: "Only for free text. No cloud keys, data stays put.",
                icon: Cpu,
                highlight: false,
              },
              {
                title: "One record updated",
                desc: "Auditable, with a ticket for any exception",
                icon: FileText,
                highlight: false,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className={`rounded-2xl p-5 flex flex-col justify-between ${
                    step.highlight
                      ? "bg-zari text-ink shadow-[0_14px_40px_rgba(247,185,62,0.22)]"
                      : "border border-ivory/12 bg-ink text-ivory"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 ${
                          step.highlight ? "text-ink" : "text-zari"
                        }`}
                      />
                      <h3 className="text-sm font-bold">{step.title}</h3>
                    </div>
                    <p
                      className={`mt-2 text-xs leading-relaxed ${
                        step.highlight ? "text-ink/85" : "text-muted-dark"
                      }`}
                    >
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-ivory/10">
            <div>
              <p className="font-mono text-5xl sm:text-6xl font-bold text-zari tabular-nums">
                ≥70%
              </p>
              <p className="mt-2 text-base font-semibold text-ivory">
                of events cost exactly $0.000
              </p>
              <p className="mt-1 text-xs text-muted-dark">
                Watch the live cost meter on every shipment.
              </p>
            </div>
            <div className="md:border-l md:border-ivory/10 md:pl-8">
              <p className="font-mono text-5xl sm:text-6xl font-bold text-zari tabular-nums">
                &lt; 3¢
              </p>
              <p className="mt-2 text-base font-semibold text-ivory">
                per shipment, all in
              </p>
              <p className="mt-1 text-xs text-muted-dark">
                Target cost across matching, parsing and messaging.
              </p>
            </div>
            <div className="md:border-l md:border-ivory/10 md:pl-8">
              <p className="font-mono text-5xl sm:text-6xl font-bold text-zari tabular-nums">
                0
              </p>
              <p className="mt-2 text-base font-semibold text-ivory">
                cloud API keys needed
              </p>
              <p className="mt-1 text-xs text-muted-dark">
                Models run locally, so nothing leaves your network.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FOOTER: Stop being the API. */}
      <footer className="bg-midnight-grid text-ivory pt-20 pb-12 overflow-hidden">
        <div className="mx-auto max-w-[1160px] px-5 text-center">
          <h2 className="font-display text-5xl sm:text-7xl leading-none tracking-tight">
            Stop being the API.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-muted-dark">
            Open the demo shipment and watch five companies share one record.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3.5">
            <Link
              to="/app"
              className="sutra-press sutra-focus inline-flex items-center gap-2 rounded-xl bg-zari px-6 py-3 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(247,185,62,0.28)]"
            >
              Open the demo shipment
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/app/connections"
              className="sutra-press sutra-focus inline-flex items-center rounded-xl border border-ivory/20 bg-ink px-5 py-3 text-sm font-semibold text-ivory hover:border-ivory/40"
            >
              Talk to us
            </Link>
          </div>
        </div>

        {/* Full-width gold route line drawing on scroll */}
        <div className="my-12 w-full">
          <svg viewBox="0 0 1440 120" className="w-full h-24" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M 0 88 C 220 40, 420 20, 620 62 C 820 104, 1080 92, 1440 34"
              fill="none"
              stroke="rgba(247, 185, 62, 0.16)"
              strokeWidth="2"
            />
            <path
              ref={footerLineRef}
              d="M 0 88 C 220 40, 420 20, 620 62 C 820 104, 1080 92, 1440 34"
              fill="none"
              stroke="#F7B93E"
              strokeWidth="2.5"
            />
            {[
              { cx: 260, cy: 52 },
              { cx: 520, cy: 46 },
              { cx: 760, cy: 84 },
              { cx: 1000, cy: 86 },
              { cx: 1240, cy: 54 },
            ].map((pt, i) => (
              <g key={i} transform={`translate(${pt.cx}, ${pt.cy})`}>
                <circle r="7" fill="#070B16" stroke="#F7B93E" strokeWidth="2.4" />
              </g>
            ))}
          </svg>
        </div>

        <div className="mx-auto max-w-[1160px] px-5 pt-4 border-t border-ivory/10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-6">
              <BrandLogo variant="lockup" height={30} />
              <p className="mt-3 text-sm font-semibold text-ivory">
                Five companies. One record. Zero chasing.
              </p>
              <p className="mt-1.5 text-xs text-muted-dark">
                Built to work alongside Softlink Global’s XportPRO and Logi-Sys.
              </p>
            </div>

            <div className="md:col-span-2 text-xs space-y-2">
              <p className="font-semibold text-ivory">Platform</p>
              <ul className="space-y-1.5 text-muted-dark">
                <li>
                  <Link to="/app/shipments/SHP-1001" className="hover:text-ivory">
                    Cargo Passport
                  </Link>
                </li>
                <li>
                  <Link to="/app/directory" className="hover:text-ivory">
                    Partner directory
                  </Link>
                </li>
                <li>
                  <Link to="/app/quotes" className="hover:text-ivory">
                    1-click RFQ
                  </Link>
                </li>
                <li>
                  <Link to="/app/shipments/SHP-1001" className="hover:text-ivory">
                    Shipment room
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 text-xs space-y-2">
              <p className="font-semibold text-ivory">Connect</p>
              <ul className="space-y-1.5 text-muted-dark">
                <li>
                  <Link to="/app/connections" className="hover:text-ivory">
                    WhatsApp
                  </Link>
                </li>
                <li>
                  <Link to="/app/connections" className="hover:text-ivory">
                    Gmail
                  </Link>
                </li>
                <li>
                  <Link to="/app/connections" className="hover:text-ivory">
                    Excel and CSV
                  </Link>
                </li>
                <li>
                  <Link to="/app/connections" className="hover:text-ivory">
                    Logi-Sys
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 text-xs space-y-2">
              <p className="font-semibold text-ivory">Company</p>
              <ul className="space-y-1.5 text-muted-dark">
                <li>
                  <a href="#platform" className="hover:text-ivory">
                    About
                  </a>
                </li>
                <li>
                  <Link to="/app/documents" className="hover:text-ivory">
                    Security
                  </Link>
                </li>
                <li>
                  <Link to="/app/settings" className="hover:text-ivory">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/app" className="hover:text-ivory">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

      {/* 3-minute tour Dialog */}
      <Dialog.Root open={tourOpen} onOpenChange={setTourOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-midnight/75 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,580px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-light bg-white p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between">
              <div>
                <Dialog.Title className="font-display text-3xl text-ink">
                  3-minute tour · SHP-1001
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-muted-light">
                  Walk through the seeded shipment from Pune to Jebel Ali.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close"
                  className="sutra-press rounded-lg border border-border-light p-1.5 text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              {[
                {
                  label: "1. Home & Night Card",
                  desc: "See 3 active shipments, 37 chase messages saved, and the 73% free-event meter.",
                  to: "/app",
                },
                {
                  label: "2. Shipment Room (SHP-1001)",
                  desc: "Inspect the 20 vs 18 carton conflict, Two-Key Baton chairs, and holiday-aware reverse clock.",
                  to: "/app/shipments/SHP-1001",
                },
                {
                  label: "3. Driver Phone (/g/demo)",
                  desc: "Complete the 3-tap pickup with zero commercial prices visible anywhere.",
                  to: "/g/demo",
                },
                {
                  label: "4. Compare Quotes & Documents",
                  desc: "Lock Mumbai Freight at ₹38,250, block +₹2,400 drift, and revoke transport extract access.",
                  to: "/app/quotes",
                },
              ].map((step) => (
                <Link
                  key={step.label}
                  to={step.to}
                  onClick={() => setTourOpen(false)}
                  className="flex items-center justify-between rounded-xl border border-border-light bg-ivory-surface px-4 py-3 hover:border-ink/40 transition-colors"
                >
                  <div>
                    <p className="font-bold text-ink">{step.label}</p>
                    <p className="text-xs text-muted-light mt-0.5">{step.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink shrink-0 ml-3" />
                </Link>
              ))}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
