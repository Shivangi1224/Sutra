import { useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Lock,
  RotateCcw,
  Ship,
  Truck,
  Warehouse,
} from "lucide-react";
import type { BatonChair } from "../types/sutra";

interface BatonNodeGraphProps {
  chairs: BatonChair[];
  incoterm?: string;
  activeLens?: string;
  onAcceptBaton: (role: BatonChair["role"]) => void;
}

const INCOTERM_EXPORTER_CHAIRS: Record<string, string[]> = {
  EXW: [],
  FCA: ["transporter", "customs_broker"],
  FAS: ["transporter", "customs_broker", "warehouse"],
  FOB: ["transporter", "customs_broker", "warehouse"],
  CFR: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  CIF: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
  DDP: ["transporter", "customs_broker", "warehouse", "freight_forwarder"],
};

// Full ordered custody relay from Exporter through Freight Forwarder
const CUSTODY_CHAIN = [
  "exporter",
  "transporter",
  "warehouse",
  "customs_broker",
  "freight_forwarder",
] as const;

type CustodyRole = (typeof CUSTODY_CHAIN)[number];

const CHAIR_FLOW_ORDER = [
  "transporter",
  "warehouse",
  "customs_broker",
  "freight_forwarder",
] as const;

const ROLE_LABELS: Record<string, string> = {
  exporter: "Exporter",
  transporter: "Transporter",
  warehouse: "Warehouse / CFS",
  customs_broker: "Customs agent",
  freight_forwarder: "Freight forwarder",
};

const ROLE_ICONS: Record<string, typeof Truck> = {
  transporter: Truck,
  warehouse: Warehouse,
  customs_broker: FileCheck2,
  freight_forwarder: Ship,
};

// Exact 760x310 coordinate system synced 1:1 with percentage positions
const GRAPH_COORDS: Record<string, { x: number; y: number }> = {
  exporter: { x: 84, y: 155 },
  transporter: { x: 266, y: 74 },
  warehouse: { x: 266, y: 236 },
  customs_broker: { x: 494, y: 74 },
  freight_forwarder: { x: 494, y: 236 },
  buyer: { x: 676, y: 155 },
};

function curveBetween(a: { x: number; y: number }, b: { x: number; y: number }, bendY = 0) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + bendY;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
}

export function BatonNodeGraph({
  chairs,
  incoterm = "FOB",
  activeLens = "exporter",
  onAcceptBaton,
}: BatonNodeGraphProps) {
  const [previewIncoterm, setPreviewIncoterm] = useState(incoterm);
  const [batonHolder, setBatonHolder] = useState<CustodyRole>("exporter");
  const [offeredTo, setOfferedTo] = useState<CustodyRole | null>(null);
  const [selectedNode, setSelectedNode] = useState<CustodyRole>("exporter");

  const ownedRoles = INCOTERM_EXPORTER_CHAIRS[previewIncoterm] ?? [];
  const chairsByRole = Object.fromEntries(chairs.map((c) => [c.role, c]));
  const orderedChairs = CHAIR_FLOW_ORDER.map(
    (role) =>
      chairsByRole[role] ?? {
        role,
        org_name: "Unassigned",
        role_subtitle: ROLE_LABELS[role],
        initials: role.slice(0, 2).toUpperCase(),
        avatar_color: "#E5DEC9",
        status: "empty" as const,
      },
  );

  const holderIdx = CUSTODY_CHAIN.indexOf(batonHolder);
  const nextCustodyRole: CustodyRole | null =
    holderIdx >= 0 && holderIdx < CUSTODY_CHAIN.length - 1
      ? CUSTODY_CHAIN[holderIdx + 1]
      : null;

  const canGiveKey1 = offeredTo === null && nextCustodyRole !== null && activeLens === batonHolder;
  const canRecallOffer = offeredTo !== null && activeLens === batonHolder;
  const canAcceptKey2 = offeredTo !== null && activeLens === offeredTo;
  const relayCompleted = batonHolder === "freight_forwarder" && offeredTo === null;

  const selectedChairObj =
    selectedNode === "exporter"
      ? chairsByRole["exporter"] ?? {
          role: "exporter" as const,
          org_name: "ABC Textiles",
          role_subtitle: "Exporter",
          initials: "AT",
          avatar_color: "#F7B93E",
          status: "accepted" as const,
        }
      : orderedChairs.find((c) => c.role === selectedNode) ?? orderedChairs[0];

  const relayEdges: Array<[string, string, number]> = [
    ["exporter", "transporter", -24],
    ["transporter", "warehouse", 0],
    ["warehouse", "customs_broker", -26],
    ["customs_broker", "freight_forwarder", 0],
    ["freight_forwarder", "buyer", 22],
  ];

  return (
    <div className="card-elevated rounded-2xl bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <h3 className="text-sm font-bold text-ink">
            Partner Chairs &amp; Two-Key Baton Graph
          </h3>
          <p className="mt-0.5 text-xs text-muted-light">
            Strict role custody under{" "}
            <span className="font-mono font-semibold text-ink">{previewIncoterm}</span>: only the
            current holder can give <span className="font-mono text-ink">Key 1</span>, and only the
            next partner can accept <span className="font-mono text-ink">Key 2</span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBatonHolder("exporter");
              setOfferedTo(null);
              setSelectedNode("exporter");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-border-light bg-paper px-2.5 py-1 text-[11px] font-medium text-muted-light hover:text-ink"
            title="Reset baton to Exporter"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <div className="flex items-center gap-1 rounded-xl bg-ivory-surface p-1 shadow-xs">
            {["EXW", "FOB", "CIF", "DDP"].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setPreviewIncoterm(term)}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                  previewIncoterm === term
                    ? "bg-zari text-ink shadow-xs"
                    : "text-muted-light hover:text-ink"
                }`}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Custody Chain Step Strip + Legend */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {CUSTODY_CHAIN.map((role, idx) => {
            const isHolder = batonHolder === role;
            const isTarget = offeredTo === role;
            const isDone = idx < holderIdx;
            return (
              <span key={role} className="inline-flex items-center gap-1">
                <span
                  className={`rounded-md px-2 py-0.5 font-semibold ${
                    isHolder
                      ? "bg-ember text-white"
                      : isTarget
                        ? "border border-dashed border-[#0F766E] bg-[#ECFDF5] text-[#0F766E]"
                        : isDone
                          ? "bg-[#ECFDF5] text-[#0F766E]"
                          : "bg-ivory-surface text-muted-light"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </span>
                {idx < CUSTODY_CHAIN.length - 1 ? (
                  <ArrowRight className="h-3 w-3 text-muted-light" />
                ) : null}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F766E]">
            <span className="h-0.5 w-4 bg-[#0F766E]" />
            Exporter Controls ({ownedRoles.length}/4)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-muted-light">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-muted-light" />
            Buyer Seat
          </span>
        </div>
      </div>

      {/* Interactive SVG Node-and-Edge Canvas (1:1 coordinate sync) */}
      <div
        className="relative h-[320px] w-full overflow-hidden rounded-2xl bg-[#FCFBF8] shadow-inner"
        style={{
          backgroundImage: "radial-gradient(rgba(13, 20, 38, 0.08) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        <svg
          viewBox="0 0 760 310"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <marker id="arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
            </marker>
            <marker id="arrow-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#9AA4BE" />
            </marker>
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#E2802A" />
            </marker>
          </defs>

          {/* Exporter -> Partner Chair Incoterm control edges */}
          {CHAIR_FLOW_ORDER.map((role) => {
            const owned = ownedRoles.includes(role);
            return (
              <path
                key={`ctrl-${role}`}
                d={curveBetween(GRAPH_COORDS.exporter, GRAPH_COORDS[role], 0)}
                fill="none"
                stroke={owned ? "#0F766E" : "#9AA4BE"}
                strokeWidth={owned ? 1.8 : 1.25}
                strokeDasharray={owned ? undefined : "5 5"}
                markerEnd={owned ? "url(#arrow-emerald)" : "url(#arrow-slate)"}
                opacity={owned ? 0.55 : 0.35}
              />
            );
          })}

          {/* Sequential Two-Key Relay Edges */}
          {relayEdges.map(([from, to, bendY], idx) => {
            const isOfferingEdge = offeredTo === to && batonHolder === from;
            const isPassed = idx < holderIdx;
            return (
              <path
                key={`relay-${from}-${to}`}
                d={curveBetween(GRAPH_COORDS[from], GRAPH_COORDS[to], bendY)}
                fill="none"
                stroke={isOfferingEdge ? "#E2802A" : isPassed ? "#0F766E" : "#CBD5E1"}
                strokeWidth={isOfferingEdge ? 3 : isPassed ? 2.4 : 1.75}
                strokeDasharray={isOfferingEdge ? "6 4" : undefined}
                markerEnd={
                  isOfferingEdge
                    ? "url(#arrow-amber)"
                    : isPassed
                      ? "url(#arrow-emerald)"
                      : "url(#arrow-slate)"
                }
              />
            );
          })}
        </svg>

        {/* Exporter Root Node (Clickable & Part of Baton Chain) */}
        <button
          type="button"
          onClick={() => setSelectedNode("exporter")}
          style={{
            left: `${(GRAPH_COORDS.exporter.x / 760) * 100}%`,
            top: `${(GRAPH_COORDS.exporter.y / 310) * 100}%`,
          }}
          className={`sutra-press absolute -translate-x-1/2 -translate-y-1/2 rounded-xl bg-midnight px-3.5 py-2.5 text-center text-ivory shadow-md transition-all ${
            batonHolder === "exporter"
              ? "ring-3 ring-ember"
              : selectedNode === "exporter"
                ? "ring-2 ring-zari"
                : ""
          }`}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zari">
            Exporter
          </div>
          <div className="text-xs font-bold whitespace-nowrap">ABC Textiles</div>
          {batonHolder === "exporter" ? (
            <div className="mt-1 rounded-full bg-ember px-2 py-0.5 text-[9px] font-bold text-white">
              Holds Baton
            </div>
          ) : (
            <div className="mt-1 text-[9px] text-[#3DDBC0]">Handed off</div>
          )}
        </button>

        {/* 4 Partner Chair Nodes */}
        {orderedChairs.map((chair) => {
          const role = chair.role as CustodyRole;
          const Icon = ROLE_ICONS[role] ?? Truck;
          const coords = GRAPH_COORDS[role];
          const isSelected = selectedNode === role;
          const isHolder = batonHolder === role;
          const isOffered = offeredTo === role;
          const roleIdx = CUSTODY_CHAIN.indexOf(role);
          const isPassed = roleIdx < holderIdx;

          return (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedNode(role)}
              style={{
                left: `${(coords.x / 760) * 100}%`,
                top: `${(coords.y / 310) * 100}%`,
              }}
              className={`sutra-press absolute -translate-x-1/2 -translate-y-1/2 w-[150px] rounded-xl bg-white p-2.5 text-left transition-all ${
                isHolder
                  ? "ring-2 ring-ember shadow-lg"
                  : isOffered
                    ? "ring-2 ring-[#0F766E] shadow-md"
                    : isSelected
                      ? "ring-2 ring-zari shadow-md"
                      : "shadow-sm hover:shadow-md"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-light">
                  <Icon className="h-3 w-3 text-ink" />
                  {ROLE_LABELS[role]?.split(" ")[0]}
                </span>
                {isHolder ? (
                  <span className="rounded-full bg-ember px-1.5 py-0.5 text-[9px] font-bold text-white">
                    Baton
                  </span>
                ) : isOffered ? (
                  <span className="rounded-full bg-[#0F766E] px-1.5 py-0.5 text-[9px] font-bold text-white">
                    Key 2
                  </span>
                ) : isPassed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-muted-light" />
                )}
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-ink">
                {chair.org_name}
              </div>
            </button>
          );
        })}

        {/* Buyer Destination Node */}
        <div
          style={{
            left: `${(GRAPH_COORDS.buyer.x / 760) * 100}%`,
            top: `${(GRAPH_COORDS.buyer.y / 310) * 100}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white px-3.5 py-2.5 text-center shadow-md"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-light">
            Buyer
          </div>
          <div className="text-xs font-bold text-ink whitespace-nowrap">Al Noor</div>
        </div>
      </div>

      {/* Strict Two-Key RBAC Action Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory-surface px-4 py-3 text-xs shadow-xs">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <ArrowRightLeft className="h-3.5 w-3.5 text-ember" />
            <span className="font-semibold text-ink">
              Baton Holder: {ROLE_LABELS[batonHolder]}
            </span>
            {offeredTo ? (
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                Key 1 Given → Awaiting {ROLE_LABELS[offeredTo]} (Key 2)
              </span>
            ) : nextCustodyRole ? (
              <span className="text-muted-light">
                · Next in chain: <strong className="text-ink">{ROLE_LABELS[nextCustodyRole]}</strong>
              </span>
            ) : (
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                ✓ Relay Complete
              </span>
            )}
          </div>
          <div className="text-[11px] text-muted-light">
            Inspecting: <span className="font-medium text-ink">{selectedChairObj.org_name}</span> ·
            Viewing tab: <span className="font-mono font-semibold text-ink">{ROLE_LABELS[activeLens] ?? activeLens}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {relayCompleted ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#0F766E]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Freight Forwarder holds final custody
            </span>
          ) : offeredTo === null && nextCustodyRole !== null ? (
            canGiveKey1 ? (
              <button
                type="button"
                onClick={() => setOfferedTo(nextCustodyRole)}
                className="sutra-press inline-flex items-center gap-1.5 rounded-lg bg-zari px-3 py-1.5 text-xs font-bold text-ink shadow-xs hover:bg-[#f9c75d]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Key 1: Give Baton → {ROLE_LABELS[nextCustodyRole]}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border-light bg-white px-3 py-1.5 text-[11px] font-semibold text-muted-light">
                <Lock className="h-3.5 w-3.5 text-ember" />
                Locked: Switch tab to &ldquo;{ROLE_LABELS[batonHolder]}&rdquo; to give Key 1
              </span>
            )
          ) : canAcceptKey2 && offeredTo !== null ? (
            <button
              type="button"
              onClick={() => {
                const target = offeredTo;
                setBatonHolder(target);
                setOfferedTo(null);
                setSelectedNode(target);
                onAcceptBaton(target as BatonChair["role"]);
              }}
              className="sutra-press inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Key 2: Accept Baton ({ROLE_LABELS[offeredTo]})
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border-light bg-white px-3 py-1.5 text-[11px] font-semibold text-muted-light">
                <Lock className="h-3.5 w-3.5 text-[#0F766E]" />
                Switch tab to &ldquo;{offeredTo ? ROLE_LABELS[offeredTo] : ""}&rdquo; to accept Key 2
              </span>
              {canRecallOffer ? (
                <button
                  type="button"
                  onClick={() => setOfferedTo(null)}
                  className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-muted-light hover:text-ink"
                >
                  Recall
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
