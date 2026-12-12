import { useState } from "react";
import { ArrowRightLeft, CheckCircle2, Clock, FileCheck2, KeyRound, Ship, Truck, Warehouse } from "lucide-react";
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

const CHAIR_FLOW_ORDER = ["transporter", "warehouse", "customs_broker", "freight_forwarder"] as const;

const ROLE_LABELS: Record<string, string> = {
  transporter: "Transporter",
  warehouse: "Warehouse / CFS",
  customs_broker: "Customs Broker",
  freight_forwarder: "Freight Forwarder",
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
  const [batonHolder, setBatonHolder] = useState<string>("customs_broker");
  const [selectedRole, setSelectedRole] = useState<string>("customs_broker");
  const [confirmingRole, setConfirmingRole] = useState<string | null>(null);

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
      }
  );
  const selectedChair = orderedChairs.find((c) => c.role === selectedRole) ?? orderedChairs[0];

  const relayEdges: Array<[string, string, number]> = [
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
            Connected custody &amp; Incoterm control graph under{" "}
            <span className="font-mono font-semibold text-ink">{previewIncoterm}</span>.
          </p>
        </div>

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

      {/* Legend */}
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#0F766E]">
          <span className="h-0.5 w-4 bg-[#0F766E]" />
          Exporter Controls ({ownedRoles.length}/4)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-muted-light">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-muted-light" />
          Buyer Side
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-ember">
          <KeyRound className="h-3.5 w-3.5" />
          Active Baton: {ROLE_LABELS[batonHolder] ?? batonHolder}
        </span>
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
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#E2802A" />
            </marker>
          </defs>

          {/* Exporter -> Partner Chair control edges */}
          {CHAIR_FLOW_ORDER.map((role) => {
            const owned = ownedRoles.includes(role);
            return (
              <path
                key={`ctrl-${role}`}
                d={curveBetween(GRAPH_COORDS.exporter, GRAPH_COORDS[role], 0)}
                fill="none"
                stroke={owned ? "#0F766E" : "#9AA4BE"}
                strokeWidth={owned ? 2 : 1.5}
                strokeDasharray={owned ? undefined : "5 5"}
                markerEnd={owned ? "url(#arrow-emerald)" : "url(#arrow-slate)"}
                opacity={owned ? 0.8 : 0.45}
              />
            );
          })}

          {/* Relay Baton Handoff Edges */}
          {relayEdges.map(([from, to, bendY]) => {
            const active = from === batonHolder;
            return (
              <path
                key={`relay-${from}-${to}`}
                d={curveBetween(GRAPH_COORDS[from], GRAPH_COORDS[to], bendY)}
                fill="none"
                stroke={active ? "#E2802A" : "#CBD5E1"}
                strokeWidth={active ? 2.5 : 1.75}
                markerEnd={active ? "url(#arrow-amber)" : "url(#arrow-slate)"}
              />
            );
          })}
        </svg>

        {/* Exporter Root Node */}
        <div
          style={{
            left: `${(GRAPH_COORDS.exporter.x / 760) * 100}%`,
            top: `${(GRAPH_COORDS.exporter.y / 310) * 100}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl bg-midnight px-3.5 py-2.5 text-center text-ivory shadow-md"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zari">Exporter</div>
          <div className="text-xs font-bold whitespace-nowrap">ABC Textiles</div>
        </div>

        {/* 4 Partner Chair Nodes */}
        {orderedChairs.map((chair) => {
          const Icon = ROLE_ICONS[chair.role] ?? Truck;
          const coords = GRAPH_COORDS[chair.role];
          const isSelected = selectedRole === chair.role;
          const isHolder = batonHolder === chair.role;
          const isAccepted = chair.status === "accepted";

          return (
            <button
              key={chair.role}
              type="button"
              onClick={() => {
                setSelectedRole(chair.role);
                setBatonHolder(chair.role);
              }}
              style={{
                left: `${(coords.x / 760) * 100}%`,
                top: `${(coords.y / 310) * 100}%`,
              }}
              className={`sutra-press absolute -translate-x-1/2 -translate-y-1/2 w-[144px] rounded-xl bg-white p-2.5 text-left transition-all ${
                isSelected
                  ? "ring-2 ring-zari shadow-lg"
                  : isHolder
                    ? "ring-2 ring-ember shadow-md"
                    : "shadow-sm hover:shadow-md"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-light">
                  <Icon className="h-3 w-3 text-ink" />
                  {ROLE_LABELS[chair.role]?.split(" ")[0]}
                </span>
                {isAccepted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-ember" />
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
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-light">Buyer</div>
          <div className="text-xs font-bold text-ink whitespace-nowrap">Al Noor</div>
        </div>
      </div>

      {/* Selected Node Action Bar */}
      {selectedChair ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory-surface px-4 py-2.5 text-xs shadow-xs">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-3.5 w-3.5 text-ember" />
            <span className="font-semibold text-ink">{selectedChair.org_name}</span>
            <span className="text-muted-light">
              · Status:{" "}
              <strong className={selectedChair.status === "accepted" ? "text-[#0F766E]" : "text-ember"}>
                {selectedChair.status.toUpperCase()}
              </strong>
            </span>
          </div>
          {selectedChair.status !== "accepted" ? (
            activeLens === selectedChair.role || activeLens === "exporter" || activeLens === "admin" ? (
              <div className="flex items-center gap-2">
                {confirmingRole === selectedChair.role ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onAcceptBaton(selectedChair.role as BatonChair["role"]);
                        setConfirmingRole(null);
                      }}
                      className="sutra-press inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm &amp; Accept Baton (Tap 2/2)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingRole(null)}
                      className="rounded-lg px-2 py-1.5 text-xs text-muted-light hover:text-ink"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingRole(selectedChair.role)}
                    className="sutra-press inline-flex items-center gap-1.5 rounded-lg bg-zari px-3 py-1.5 text-xs font-bold text-ink shadow-xs hover:bg-[#f9c75d]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Stage Transfer (Tap 1/2)
                  </button>
                )}
              </div>
            ) : (
              <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-muted-light shadow-xs">
                RBAC: Switch to {ROLE_LABELS[selectedChair.role] ?? selectedChair.role} lens to transfer
              </span>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
