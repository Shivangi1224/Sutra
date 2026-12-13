import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Eye,
  FileText,
  Globe,
  Lock,
  MessageSquare,
  Plus,
  Send,
} from "lucide-react";
import { DriverPhoneFlow } from "../components/DriverPhoneFlow";
import { BatonNodeGraph } from "../components/BatonNodeGraph";
import { useWorkspace } from "../context/WorkspaceContext";
import { sutraApi } from "../lib/api";
import type { BatonChair, MilestoneEntry, QuantityConflict, ReverseClockStep } from "../types/sutra";

type RoomLens =
  | "exporter"
  | "transporter"
  | "warehouse"
  | "customs_broker"
  | "freight_forwarder"
  | "admin";

export function ShipmentRoomPage() {
  const navigate = useNavigate();
  const { shipmentId = "SHP-1001" } = useParams();
  const {
    backendLive,
    shipments,
    batonChairs,
    acceptBaton,
    milestones,
    conflicts,
    requestRecount,
    resolveConflict,
    reverseClock,
    documents,
    setNewShipmentOpen,
  } = useWorkspace();

  const [lens, setLens] = useState<RoomLens>("exporter");
  const [ticketExpanded, setTicketExpanded] = useState(false);
  const [roomConflicts, setRoomConflicts] = useState<QuantityConflict[]>([]);
  const [roomClock, setRoomClock] = useState<ReverseClockStep[]>([]);

  const shipment =
    shipments.find((s) => s.shipment_id === shipmentId) ?? shipments[0];
  const isDemoSpine = shipment.shipment_id === "SHP-1001";

  useEffect(() => {
    if (isDemoSpine || !backendLive) {
      setRoomConflicts([]);
      setRoomClock([]);
      return;
    }
    let active = true;
    (async () => {
      const [cRes, clkRes] = await Promise.all([
        sutraApi.listConflicts(shipment.shipment_id),
        sutraApi.getReverseClock(shipment.shipment_id),
      ]);
      if (!active) return;
      if (cRes.live) setRoomConflicts(cRes.data);
      if (clkRes.live && Array.isArray(clkRes.data)) {
        setRoomClock(
          (clkRes.data as ReverseClockStep[]).map((step) => ({
            ...step,
            deadline_label:
              step.deadline_label ??
              new Date(step.deadline_ist).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              }),
          }))
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [shipment.shipment_id, isDemoSpine, backendLive]);

  const activeConflicts = isDemoSpine ? conflicts : roomConflicts;
  const openConflict = activeConflicts.find((c) => c.status === "open") ?? activeConflicts[0];
  const roomFrozen = activeConflicts.some((c) => c.status === "open");

  const activeChairs: BatonChair[] = useMemo(() => {
    if (isDemoSpine) return batonChairs;
    const assigned = shipment.assigned_lsps ?? {};
    const roles: Array<{ role: BatonChair["role"]; subtitle: string; initials: string; color: string }> = [
      { role: "exporter", subtitle: "Exporter", initials: "EX", color: "#F7B93E" },
      { role: "transporter", subtitle: "Transporter", initials: "TR", color: "#3DDBC0" },
      { role: "warehouse", subtitle: "Warehouse / CFS", initials: "WH", color: "#60A5FA" },
      { role: "customs_broker", subtitle: "Customs agent", initials: "CH", color: "#7C6CFF" },
      { role: "freight_forwarder", subtitle: "Freight forwarder", initials: "FF", color: "#F7B93E" },
    ];
    return roles.map((r) => {
      const assignedId = r.role === "exporter" ? shipment.exporter_name : assigned[r.role];
      return {
        role: r.role,
        initials: r.initials,
        avatar_color: r.color,
        org_name: assignedId ?? "Unassigned chair",
        role_subtitle: r.subtitle,
        required: true,
        assigned_org_id: assignedId ?? null,
        status: assignedId ? "accepted" : "empty",
      };
    });
  }, [isDemoSpine, batonChairs, shipment]);

  const activeMilestones: MilestoneEntry[] = useMemo(() => {
    if (isDemoSpine) return milestones;
    const order = [
      { key: "RFQ_SENT", title: "Quotes requested" },
      { key: "BOOKED", title: "Booking confirmed" },
      { key: "CARTING", title: "CFS carting & stuffing" },
      { key: "CUSTOMS_FILED", title: "Customs filing" },
      { key: "LEO_GRANTED", title: "LEO granted" },
      { key: "VESSEL_SAILED", title: "Vessel departed" },
      { key: "DELIVERED", title: "Delivered" },
    ];
    const currentIdx = Math.max(
      0,
      order.findIndex((o) => o.key === shipment.status)
    );
    return order.map((o, idx) => ({
      id: `ms-${o.key}`,
      title: o.title,
      subtitle: idx === currentIdx ? shipment.baton_note ?? "Current stage" : "",
      date_label: idx <= currentIdx ? "Done" : "Pending",
      state: idx <= currentIdx ? "done" : "upcoming",
    }));
  }, [isDemoSpine, milestones, shipment]);

  const activeClock = isDemoSpine
    ? reverseClock
    : roomClock.length > 0
    ? roomClock
    : reverseClock;

  const activeDocuments = useMemo(() => {
    if (isDemoSpine) return documents;
    return (shipment.available_docs ?? []).map((docType, idx) => ({
      doc_id: `${shipment.shipment_id}-DOC-${idx + 1}`,
      shipment_id: shipment.shipment_id,
      doc_type: docType,
      title: docType.replaceAll("_", " "),
      subtitle: "Verified on Cargo Passport",
      version: 1,
      sight_status: "shared" as const,
      badge_label: "Shared",
      shared_with_roles: ["exporter", "customs_broker"] as BatonChair["role"][],
    }));
  }, [isDemoSpine, documents, shipment]);

  const acceptedCount = activeChairs.filter((c) => c.status === "accepted").length;

  const isPriceHidden = lens === "transporter" || lens === "warehouse";
  const customsChair = activeChairs.find((c) => c.role === "customs_broker");
  const customsAccepted = customsChair?.status === "accepted";

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      {/* Top Shipments Bar / Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-light bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/app/shipments"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-zari"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All shipments ({shipments.length})
          </Link>
          <span className="text-border-light">|</span>
          <label htmlFor="shipment-room-switcher" className="sr-only">
            Switch active shipment
          </label>
          <select
            id="shipment-room-switcher"
            value={shipment.shipment_id}
            onChange={(e) => navigate(`/app/shipments/${e.target.value}`)}
            className="rounded-lg border border-border-light bg-ivory-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink"
          >
            {shipments.map((s) => (
              <option key={s.shipment_id} value={s.shipment_id}>
                {s.shipment_id} · {s.origin_locode} → {s.destination_locode} ({s.stage_label ?? s.status})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setNewShipmentOpen(true)}
          className="sutra-press inline-flex items-center gap-1.5 rounded-xl bg-zari px-3 py-1.5 text-xs font-bold text-ink"
        >
          <Plus className="h-3.5 w-3.5" />
          New shipment
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-muted-light">
            Shipments / {shipment.shipment_id}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-4xl leading-none text-ink tracking-tight">
              {shipment.shipment_id}
            </h1>
            <span className="rounded-md border border-border-light bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
              {shipment.incoterm}
            </span>
            <span className="rounded-full bg-zari/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#9B6B08]">
              {shipment.stage_label ?? "Received at CFS"}
            </span>
            {roomFrozen && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#C94435]">
                <AlertTriangle className="h-3 w-3" />
                1 conflict
              </span>
            )}
          </div>
          <p className="mt-1.5 max-w-xl text-xs text-muted-light leading-relaxed">
            {shipment.exporter_name} → {shipment.destination_name ?? shipment.destination_locode} ·{" "}
            {shipment.items[0]?.description} · {shipment.items[0]?.cartons} cartons ·{" "}
            {shipment.items[0]?.gross_weight_kg} kg ·{" "}
            <span className="font-mono">HS {shipment.items[0]?.hs_code}</span>
          </p>
        </div>

        {/* Lens Switcher (Radix Tabs) */}
        <div className="flex shrink-0 flex-col items-start lg:items-end gap-1">
          <span className="text-[11px] text-muted-light">Viewing as</span>
          <Tabs.Root value={lens} onValueChange={(v) => setLens(v as RoomLens)}>
            <Tabs.List className="inline-flex flex-nowrap items-center whitespace-nowrap overflow-x-auto max-w-full rounded-xl border border-border-light bg-white p-1 gap-0.5">
              {[
                { id: "exporter", label: "Exporter" },
                { id: "transporter", label: "Transporter" },
                { id: "warehouse", label: "Warehouse" },
                { id: "customs_broker", label: "Customs agent" },
                { id: "freight_forwarder", label: "Freight forwarder" },
                { id: "admin", label: "Admin" },
              ].map((t) => (
                <Tabs.Trigger
                  key={t.id}
                  value={t.id}
                  className="sutra-press shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors data-[state=active]:bg-ink data-[state=active]:text-ivory"
                >
                  {t.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
        </div>
      </div>

      {/* Conflict Banner */}
      {roomFrozen && openConflict ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-conflict/35 bg-[#FFF4F2] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-conflict text-white">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#B93829]">
                Dispatch is frozen: {openConflict.value_a} picked up,{" "}
                {openConflict.value_b} received
              </h2>
              <p className="mt-0.5 text-xs text-[#6B2D26]">
                Two cartons are unaccounted for. Customs filing waits until the count
                matches.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={requestRecount}
              className="sutra-press rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-ivory hover:bg-ink-elevated"
            >
              Ask SafeStore to recount
            </button>
            <button
              type="button"
              onClick={() => setTicketExpanded((v) => !v)}
              className="sutra-press rounded-xl border border-conflict/35 bg-white px-4 py-2 text-xs font-semibold text-[#B93829]"
            >
              Raise ticket
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="rounded-2xl border border-verified/35 bg-verified/12 px-5 py-3.5 flex items-center justify-between text-xs text-[#0B6D5E]">
          <span className="font-semibold">
            ✓ {isDemoSpine ? "Carton count matched. Dispatch unfrozen for customs filing." : `No quantity conflicts on ${shipment.shipment_id}. Ready for partner handoffs.`}
          </span>
        </div>
      )}

      {ticketExpanded && roomFrozen && openConflict && (
        <div className="rounded-2xl border border-border-light bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-bold text-ink">
              Coordination Ticket TKT-1001-01 · Assigned to SafeStore CFS
            </p>
            <p className="text-muted-light mt-0.5">
              Resolve by short-shipping 18 cartons or recounting to 20.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void resolveConflict(
                  openConflict.conflict_id,
                  "resolved_by_short_ship",
                  "Short-shipped at 18 cartons with exporter approval"
                )
              }
              className="sutra-press rounded-xl bg-zari px-3.5 py-2 font-bold text-ink"
            >
              Approve short-ship (18)
            </button>
          </div>
        </div>
      )}

      {/* Always-visible Two-Key Baton Graph across all viewing lenses */}
      <BatonNodeGraph
        chairs={batonChairs}
        incoterm={shipment.incoterm}
        activeLens={lens}
        onAcceptBaton={acceptBaton}
      />

      {/* Transporter Phone Lens Inline View (Zero Prices!) */}
      {isPriceHidden ? (
        <motion.div
          key="transporter-lens"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start rounded-2xl border border-lens/25 bg-midnight-grid p-6 text-ivory"
        >
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lens/20 px-3 py-1 text-xs font-semibold text-[#C6BEFF]">
              <Lock className="h-3.5 w-3.5" />
              Server-side RBAC projection: Transporter phone
            </span>
            <h2 className="font-display text-3xl sm:text-4xl text-ivory">
              The driver sees pickup, load and tally — zero prices.
            </h2>
            <p className="text-sm text-muted-dark leading-relaxed">
              Commercial invoice totals, unit prices, and forwarder freight quotes are
              stripped before anything reaches Western Road Cargo or{" "}
              <Link to="/g/demo" className="font-mono text-zari underline">
                /g/demo
              </Link>
              .
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/g/demo"
                className="sutra-press rounded-xl bg-zari px-4 py-2.5 text-xs font-bold text-ink"
              >
                Open standalone /g/demo route
              </Link>
              <Link
                to="/c/demo"
                className="sutra-press rounded-xl border border-ivory/20 bg-ink px-4 py-2.5 text-xs font-semibold text-ivory"
              >
                Open buyer view /c/demo
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <DriverPhoneFlow />
          </div>
        </motion.div>
      ) : (
        /* 3-Column Shipment Room matching Sutra_UI_Design.pdf Page 17 */
        <div className="space-y-5">
        <motion.div
          key={lens}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          {/* Left: Who's in the room (Connected Node Graph) */}
          <div className="lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-border-light bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-border-light">
                <h2 className="text-xs font-bold text-ink">Who’s in the room</h2>
                <span className="font-mono text-[11px] text-muted-light">
                  {acceptedCount} of 7 nodes
                </span>
              </div>

              <div className="relative mt-4 space-y-3 pl-5 before:absolute before:top-4 before:bottom-4 before:left-[9px] before:w-[2px] before:bg-border-light">
                {activeChairs.map((chair) => {
                  const isEmpty = chair.status === "empty";
                  const isOffered = chair.status === "offered";
                  const isAccepted = chair.status === "accepted";
                  return (
                    <div
                      key={chair.role}
                      className="relative flex items-center justify-between gap-2 rounded-xl bg-ivory-surface/70 p-2 text-xs shadow-xs transition-shadow hover:shadow-sm"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[18px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white shadow-xs ${
                          isAccepted
                            ? "bg-verified"
                            : isEmpty
                              ? "bg-border-light"
                              : "bg-zari"
                        }`}
                      />
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            isEmpty
                              ? "border border-dashed border-ink/25 bg-ivory-surface text-muted-light"
                              : ""
                          }`}
                          style={
                            isEmpty
                              ? undefined
                              : {
                                  backgroundColor: chair.avatar_color,
                                  color:
                                    chair.initials === "GC" ? "#F7F2E8" : "#070B16",
                                }
                          }
                        >
                          {isEmpty ? <Plus className="h-3.5 w-3.5" /> : chair.initials}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`font-semibold truncate ${
                              isEmpty ? "text-muted-light" : "text-ink"
                            }`}
                          >
                            {chair.org_name}
                          </p>
                          <p className="text-[10.5px] text-muted-light truncate">
                            {chair.role_subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {chair.role === "exporter" && (
                          <span className="text-[10.5px] font-semibold text-muted-light">
                            Owner
                          </span>
                        )}
                        {(chair.role === "transporter" ||
                          chair.role === "warehouse") && (
                          <span className="rounded-full bg-verified/15 px-2 py-0.5 text-[10px] font-semibold text-[#0B6D5E]">
                            Baton accepted
                          </span>
                        )}
                        {chair.role === "customs_broker" && (
                          <div className="flex items-center gap-1.5">
                            <motion.span
                              animate={{
                                x: customsAccepted ? 0 : -2,
                                scale: customsAccepted ? 1.15 : 1,
                              }}
                              transition={{ type: "spring", stiffness: 300, damping: 22 }}
                              className={`inline-block h-1.5 w-1.5 rounded-full ${
                                customsAccepted ? "bg-verified" : "bg-zari"
                              }`}
                            />
                            {isOffered ? (
                              <button
                                type="button"
                                onClick={() => acceptBaton("customs_broker")}
                                className="rounded-full bg-zari/20 px-2 py-0.5 text-[10px] font-semibold text-[#9B6B08] hover:bg-zari/35"
                              >
                                Waiting to accept
                              </button>
                            ) : (
                              <span className="rounded-full bg-verified/15 px-2 py-0.5 text-[10px] font-semibold text-[#0B6D5E]">
                                Baton accepted
                              </span>
                            )}
                          </div>
                        )}
                        {chair.role === "freight_forwarder" && (
                          <span className="rounded-full bg-ivory px-2 py-0.5 text-[10px] font-semibold text-ink border border-border-light">
                            Quote locked
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-zari/40 bg-[#FFF9EA] p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Globe className="h-3.5 w-3.5 text-[#B87B06]" />
                What FOB means for you
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#5C4A1E]">
                You look after everything until the goods are on the ship. The buyer
                takes over from there, so those chairs stay empty.
              </p>
            </div>
          </div>

          {/* Center: Milestones */}
          <div className="lg:col-span-5 rounded-2xl border border-border-light bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-border-light">
              <h2 className="text-sm font-bold text-ink">Milestones</h2>
              <span className="text-[11px] text-muted-light">
                Each handoff needs a second key
              </span>
            </div>

            <div className="mt-4 space-y-4 relative">
              {activeMilestones.map((ms, idx) => {
                const isDone = ms.state === "done";
                const isConflict = ms.state === "conflict";
                return (
                  <div key={ms.id} className="relative flex gap-3.5">
                    {/* vertical line */}
                    {idx < activeMilestones.length - 1 && (
                      <span className="absolute left-[11px] top-6 bottom-[-16px] w-px bg-border-light" />
                    )}

                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isDone
                          ? "bg-zari text-ink"
                          : isConflict
                          ? "bg-conflict text-white"
                          : "border border-border-light bg-white text-muted-light"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      ) : isConflict ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        ""
                      )}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={`text-xs font-bold ${
                            isConflict ? "text-[#C94435]" : "text-ink"
                          }`}
                        >
                          {ms.title}
                        </p>
                        <span className="font-mono text-[10.5px] text-muted-light">
                          {ms.date_label}
                        </span>
                      </div>
                      {ms.subtitle && (
                        <p className="mt-0.5 text-[11.5px] text-muted-light">
                          {ms.subtitle}
                        </p>
                      )}
                      {ms.notes && (
                        <div className="mt-2 space-y-1.5">
                          {ms.notes.map((n) => (
                            <div
                              key={n.id}
                              className={`rounded-xl px-3 py-2 text-[11px] leading-snug ${
                                n.tone === "lens"
                                  ? "bg-lens/10 text-[#493BBF]"
                                  : n.tone === "verified"
                                  ? "bg-verified/12 text-[#0B6D5E]"
                                  : "bg-[#FFF6E3] text-[#8C6108]"
                              }`}
                            >
                              {n.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Reverse clock + Documents + Chase counter */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-border-light bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-ink">
                  <Clock className="h-3.5 w-3.5 text-zari" />
                  Reverse cut-off clock
                </span>
                <span className="rounded-full bg-lens/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-lens">
                  IST
                </span>
              </div>

              <p className="mt-2 font-mono text-3xl font-bold text-ink tabular-nums">
                2d 05h
              </p>
              <p className="mt-0.5 text-[11px] text-muted-light">
                CFS gate closes Wed 16 Dec, 18:00
              </p>

              <ul className="mt-3 space-y-1.5 text-[11.5px]">
                {activeClock.map((step, idx) => (
                  <li key={step.step_name} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-ink">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          idx === 0 ? "bg-conflict" : "bg-ink/40"
                        }`}
                      />
                      {step.step_name}
                    </span>
                    <span className="font-mono text-muted-light">
                      {step.deadline_label}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-3 pt-2.5 border-t border-border-light text-[10.5px] text-muted-light">
                Skips Sunday and the CFS holiday on 25 Dec
              </p>
            </div>

            <div className="rounded-2xl border border-border-light bg-white p-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-border-light">
                <Link
                  to="/app/documents"
                  className="text-xs font-bold text-ink hover:underline"
                >
                  Documents
                </Link>
                <span className="rounded-full bg-[#FFF0EE] px-2 py-0.5 text-[10px] font-semibold text-[#C94435]">
                  1 mismatch
                </span>
              </div>

              <div className="mt-2.5 space-y-2">
                {activeDocuments.length === 0 ? (
                  <p className="text-[11px] text-muted-light py-2">
                    No documents uploaded yet for {shipment.shipment_id}.
                  </p>
                ) : activeDocuments.map((d) => (
                  <Link
                    key={d.doc_id}
                    to="/app/documents"
                    className="flex items-center justify-between gap-2 rounded-xl border border-border-light/80 bg-ivory-surface px-3 py-2 text-xs hover:border-ink/30"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-3.5 w-3.5 text-muted-light shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate">{d.title}</p>
                        <p className="text-[10px] text-muted-light truncate">
                          {d.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        d.sight_status === "sighted"
                          ? "bg-verified/15 text-[#0B6D5E]"
                          : d.sight_status === "shared"
                          ? "bg-zari/20 text-[#9B6B08]"
                          : "bg-white border border-border-light text-ink"
                      }`}
                    >
                      {d.sight_status === "private" && <Lock className="h-2.5 w-2.5" />}
                      {d.sight_status === "shared" && <Send className="h-2.5 w-2.5" />}
                      {d.sight_status === "sighted" && <Eye className="h-2.5 w-2.5" />}
                      {d.sight_status === "sighted" ? "Sighted 09:42" : d.badge_label}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-verified/30 bg-verified/10 px-4 py-3.5 flex items-start gap-2.5 text-xs">
              <MessageSquare className="h-4 w-4 text-[#0B6D5E] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#0B6D5E]">Sutra chased for you</p>
                <p className="text-[#14584C] mt-0.5">
                  8 nudges on WhatsApp and Gmail. You sent 0.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              <Link
                to="/g/demo"
                className="rounded-lg border border-border-light bg-white px-2.5 py-1.5 font-mono font-semibold text-ink hover:bg-ivory"
              >
                /g/demo (Driver)
              </Link>
              <Link
                to="/c/demo"
                className="rounded-lg border border-border-light bg-white px-2.5 py-1.5 font-mono font-semibold text-ink hover:bg-ivory"
              >
                /c/demo (Buyer)
              </Link>
            </div>
          </div>
        </motion.div>
        </div>
      )}

      <p className="text-[11px] text-muted-light">Sample data for design purposes.</p>
    </div>
  );
}
