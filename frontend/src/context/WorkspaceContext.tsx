import React, { createContext, use, useCallback, useEffect, useState } from "react";
import type {
  AgentEvent,
  BatonChair,
  ChannelType,
  ConflictStatus,
  CoordinationTicket,
  Currency,
  DocumentItem,
  LensRole,
  LSPProfile,
  MilestoneEntry,
  NormalizedQuote,
  PreCustomsRow,
  QuantityConflict,
  QuoteDriftAlert,
  QuoteLockRecord,
  ReverseClockStep,
  ShipmentRecord,
  TransportExtract,
} from "../types/sutra";
import {
  FX_RATES_TO_INR,
  SEED_BATON_CHAIRS,
  SEED_CONFLICTS,
  SEED_DOCUMENTS,
  SEED_EVENTS,
  SEED_LSPS,
  SEED_MILESTONES,
  SEED_PRE_CUSTOMS_CHECK,
  SEED_QUOTES,
  SEED_QUOTE_LOCK,
  SEED_RATE_DRIFT_ALERT,
  SEED_REVERSE_CLOCK,
  SEED_SHIPMENTS,
  SEED_TICKETS,
  SEED_TRANSPORT_EXTRACT,
} from "../data/seed";
import { sutraApi } from "../lib/api";
import { enrichLsp, enrichShipment } from "../lib/enrich";

export interface ToastNotice {
  id: string;
  tone: "verified" | "zari" | "conflict" | "lens";
  title: string;
  detail?: string;
}

interface WorkspaceContextValue {
  backendLive: boolean;
  currency: Currency;
  fxRates: Record<string, number>;
  fxSource: string;
  setCurrency: (c: Currency, refresh?: boolean) => Promise<void>;

  shipments: ShipmentRecord[];
  activeShipment: ShipmentRecord;
  refreshShipments: () => Promise<void>;
  addShipment: (input: {
    exporter_name?: string;
    origin_locode: string;
    origin_name: string;
    destination_locode: string;
    destination_name: string;
    incoterm: ShipmentRecord["incoterm"];
    container_type?: string;
    description: string;
    hs_code: string;
    cartons: number;
    gross_weight_kg: number;
  }) => Promise<ShipmentRecord>;

  lsps: LSPProfile[];
  selectedPartnerIds: string[];
  togglePartnerSelection: (lspId: string) => void;
  clearPartnerSelection: () => void;

  quotes: NormalizedQuote[];
  quoteLocked: boolean;
  lockedQuote: QuoteLockRecord | null;
  rateDriftAlert: QuoteDriftAlert | null;
  driftDismissed: boolean;
  driftResolution: string | null;
  awardAndLockQuote: (quote: NormalizedQuote) => Promise<void>;
  simulateRateDrift: () => Promise<void>;
  keepLockedPrice: () => void;
  routeDriftToBuyer: () => void;
  approveDriftAddendum: () => void;

  batonChairs: BatonChair[];
  acceptBaton: (role: LensRole) => void;
  milestones: MilestoneEntry[];
  conflicts: QuantityConflict[];
  isDispatchFrozen: boolean;
  requestRecount: () => void;
  resolveConflict: (
    conflictId: string,
    status: ConflictStatus,
    note: string
  ) => Promise<void>;
  submitDriverTally: (
    vehicleNo: string,
    cartonCount: number,
    condition: "good" | "damaged" | "short"
  ) => Promise<{ conflictCreated: boolean }>;

  reverseClock: ReverseClockStep[];
  documents: DocumentItem[];
  preCustomsRows: PreCustomsRow[];
  transportExtract: TransportExtract;
  sightDocument: (docId: string) => Promise<void>;
  revokeTransportExtract: () => Promise<void>;
  restoreTransportExtract: () => void;
  fixShippingBillTotal: () => void;

  tickets: CoordinationTicket[];
  events: AgentEvent[];
  totalEventsCount: number;
  deterministicPct: number;
  totalCostUsd: number;
  chaseMessagesSaved: number;

  requestQuotesOpen: boolean;
  setRequestQuotesOpen: (open: boolean) => void;
  dispatchRfqs: (
    partnerIds: string[],
    channels: ChannelType[],
    dueLabel: string
  ) => Promise<void>;

  newShipmentOpen: boolean;
  setNewShipmentOpen: (open: boolean) => void;

  toast: ToastNotice | null;
  pushToast: (notice: Omit<ToastNotice, "id">) => void;
  clearToast: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [backendLive, setBackendLive] = useState(false);
  const [liveDriverToken, setLiveDriverToken] = useState<string>("demo");
  const [currency, setCurrencyState] = useState<Currency>("INR");
  const [fxRates, setFxRates] = useState<Record<string, number>>(FX_RATES_TO_INR);
  const [fxSource, setFxSource] = useState("deterministic_fallback");

  const [shipments, setShipments] = useState<ShipmentRecord[]>(SEED_SHIPMENTS);
  const [lsps, setLsps] = useState<LSPProfile[]>(SEED_LSPS);
  const [selectedPartnerIds, setSelectedPartnerIds] = useState<string[]>([
    "LSP-CHA-KC",
    "LSP-CHA-001",
    "LSP-CHA-HC",
  ]);

  const [quotes, setQuotes] = useState<NormalizedQuote[]>(SEED_QUOTES);
  const [quoteLocked, setQuoteLocked] = useState(true);
  const [lockedQuote, setLockedQuote] = useState<QuoteLockRecord | null>(SEED_QUOTE_LOCK);
  const [rateDriftAlert, setRateDriftAlert] = useState<QuoteDriftAlert | null>(
    SEED_RATE_DRIFT_ALERT
  );
  const [driftDismissed, setDriftDismissed] = useState(false);
  const [driftResolution, setDriftResolution] = useState<string | null>(null);

  const [batonChairs, setBatonChairs] = useState<BatonChair[]>(SEED_BATON_CHAIRS);
  const [milestones, setMilestones] = useState<MilestoneEntry[]>(SEED_MILESTONES);
  const [conflicts, setConflicts] = useState<QuantityConflict[]>(SEED_CONFLICTS);
  const [reverseClock] = useState<ReverseClockStep[]>(SEED_REVERSE_CLOCK);
  const [documents, setDocuments] = useState<DocumentItem[]>(SEED_DOCUMENTS);
  const [preCustomsRows, setPreCustomsRows] = useState<PreCustomsRow[]>(SEED_PRE_CUSTOMS_CHECK);
  const [transportExtract, setTransportExtract] = useState<TransportExtract>(
    SEED_TRANSPORT_EXTRACT
  );
  const [tickets, setTickets] = useState<CoordinationTicket[]>(SEED_TICKETS);
  const [events, setEvents] = useState<AgentEvent[]>(SEED_EVENTS);
  const [totalEventsCount, setTotalEventsCount] = useState(41);
  const [deterministicPct, setDeterministicPct] = useState(73);
  const [totalCostUsd, setTotalCostUsd] = useState(0.004);
  const [chaseMessagesSaved, setChaseMessagesSaved] = useState(37);

  const [requestQuotesOpen, setRequestQuotesOpen] = useState(false);
  const [newShipmentOpen, setNewShipmentOpen] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const pushToast = useCallback((notice: Omit<ToastNotice, "id">) => {
    const id = `tst-${Date.now()}`;
    setToast({ ...notice, id });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const refreshShipments = useCallback(async () => {
    const res = await sutraApi.listShipments();
    if (res.live && res.data.length > 0) {
      setShipments(res.data.map(enrichShipment));
    }
  }, []);

  // Probe anuj-devspace/logithon backend on startup; hydrate live state while keeping UI design fields
  useEffect(() => {
    let active = true;
    (async () => {
      const ok = await sutraApi.checkHealth();
      if (!active) return;
      setBackendLive(ok);
      if (ok) {
        const [fx, telemetry, guestTok, liveConflicts, liveShipments, liveLsps] = await Promise.all([
          sutraApi.getCurrencySettings(false),
          sutraApi.getTelemetrySummary(),
          sutraApi.createGuestToken("SHP-1001", "transporter", "Western Road Cargo (Driver: Ramesh)"),
          sutraApi.listConflicts("SHP-1001"),
          sutraApi.listShipments(),
          sutraApi.listLsps(),
        ]);
        if (!active) return;
        if (liveShipments.live && liveShipments.data.length > 0) {
          setShipments(liveShipments.data.map(enrichShipment));
        }
        if (liveLsps.live && liveLsps.data.length > 0) {
          setLsps(liveLsps.data.map((l, idx) => enrichLsp(l, idx)));
        }
        if (fx.live) {
          setCurrencyState(fx.data.default_currency);
          setFxRates(fx.data.fx_rates_to_inr);
          setFxSource(fx.data.fx_source);
        }
        if (telemetry.live) {
          setTotalEventsCount(telemetry.data.total_events || 41);
          setDeterministicPct(Math.round(telemetry.data.deterministic_pct || 73));
          setTotalCostUsd(telemetry.data.total_cost_usd ?? 0.004);
        }
        if (guestTok.live) {
          setLiveDriverToken(guestTok.data.token);
        }
        if (liveConflicts.live && liveConflicts.data.length > 0) {
          const c0 = liveConflicts.data[0];
          setConflicts((prev) =>
            prev.map((p) =>
              p.conflict_id === c0.conflict_id
                ? { ...p, status: c0.status, resolution_note: c0.resolution_note }
                : p
            )
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeShipment =
    shipments.find((s) => s.shipment_id === "SHP-1001") ?? shipments[0];

  const isDispatchFrozen = conflicts.some((c) => c.status === "open");

  const setCurrency = useCallback(
    async (c: Currency, refresh = false) => {
      setCurrencyState(c);
      const res = await sutraApi.updateCurrencySettings(c, refresh);
      if (res.data.fx_rates_to_inr) {
        setFxRates(res.data.fx_rates_to_inr);
        setFxSource(res.data.fx_source);
      }
      pushToast({
        tone: "verified",
        title: `Currency set to ${c}`,
        detail: `All quotes converted using ${res.data.fx_source === "deterministic_fallback" ? "sample live FX" : "live FX"}.`,
      });
    },
    [pushToast]
  );

  const addShipment = useCallback(
    async (input: {
      exporter_name?: string;
      origin_locode: string;
      origin_name: string;
      destination_locode: string;
      destination_name: string;
      incoterm: ShipmentRecord["incoterm"];
      container_type?: string;
      description: string;
      hs_code: string;
      cartons: number;
      gross_weight_kg: number;
    }): Promise<ShipmentRecord> => {
      const cartons = Math.max(1, Number(input.cartons) || 20);
      const grossKg = Math.max(1, Number(input.gross_weight_kg) || 250);
      const netKg = Math.max(1, Math.round(grossKg * 0.94));
      const qty = cartons * 50;
      const total = cartons * 250;
      const exporter = input.exporter_name?.trim() || "ABC Textiles, Pune";
      const container = input.container_type?.trim() || "20GP";

      const created = await sutraApi.createShipment({
        exporter_name: exporter,
        origin_locode: input.origin_locode,
        destination_locode: input.destination_locode,
        incoterm: input.incoterm,
        currency: "USD",
        container_type: container,
        items: [
          {
            description: input.description.trim() || "Export Consignment",
            hs_code: input.hs_code.replace(/\./g, "").trim() || "61091000",
            quantity: qty,
            cartons,
            net_weight_kg: netKg,
            gross_weight_kg: grossKg,
            unit_price: 5.0,
            line_total: total,
          },
        ],
        invoice_total: total,
        required_services: ["freight_forwarder", "customs_broker", "transporter"],
      });

      const newRec = enrichShipment({
        ...created.data,
        origin_name: input.origin_name,
        destination_name: input.destination_name,
        container_type: `${input.incoterm} · ${cartons} cartons`,
        stage_label: "Quotes requested",
        cutoff_label: "4d 12h",
        baton_holder: exporter.split(",")[0],
        baton_note: "Awaiting quotes",
      });

      if (created.live) {
        setBackendLive(true);
        const [listed, telemetry] = await Promise.all([
          sutraApi.listShipments(),
          sutraApi.getTelemetrySummary(),
        ]);
        if (listed.live && listed.data.length > 0) {
          const enrichedList = listed.data.map((s) =>
            s.shipment_id === newRec.shipment_id ? newRec : enrichShipment(s)
          );
          setShipments(
            enrichedList.some((s) => s.shipment_id === newRec.shipment_id)
              ? enrichedList
              : [newRec, ...enrichedList]
          );
        } else {
          setShipments((prev) => [newRec, ...prev]);
        }
        if (telemetry.live) {
          setTotalEventsCount(telemetry.data.total_events || 41);
          setDeterministicPct(Math.round(telemetry.data.deterministic_pct || 73));
          setTotalCostUsd(telemetry.data.total_cost_usd ?? 0.004);
        }
      } else {
        setShipments((prev) => [newRec, ...prev]);
      }

      setNewShipmentOpen(false);
      pushToast({
        tone: "zari",
        title: `${newRec.shipment_id} created`,
        detail: `${input.origin_name} → ${input.destination_name} · ${cartons} cartons`,
      });
      return newRec;
    },
    [pushToast]
  );

  const togglePartnerSelection = useCallback((lspId: string) => {
    setSelectedPartnerIds((prev) => {
      if (prev.includes(lspId)) return prev.filter((id) => id !== lspId);
      if (prev.length >= 5) return prev;
      return [...prev, lspId];
    });
  }, []);

  const clearPartnerSelection = useCallback(() => {
    setSelectedPartnerIds([]);
  }, []);

  const awardAndLockQuote = useCallback(
    async (quote: NormalizedQuote) => {
      const res = await sutraApi.lockQuote(quote.quote_id);
      setQuoteLocked(true);
      setLockedQuote({
        ...res.data,
        lsp_name: quote.lsp_name,
        locked_total_inr: quote.total_inr,
      });
      setDriftDismissed(false);
      setRateDriftAlert({
        ...SEED_RATE_DRIFT_ALERT,
        quote_id: quote.quote_id,
        locked_total_inr: quote.total_inr,
        attempted_total_inr: quote.total_inr + 2400,
        message: `${quote.lsp_name.split(" ")[0]} Freight asked for +₹2,400 on destination handling. Your locked quote of ₹${quote.total_inr.toLocaleString("en-IN")} stands.`,
      });
      pushToast({
        tone: "verified",
        title: `Quote locked with ${quote.lsp_name}`,
        detail: `Awarded at ₹${quote.total_inr.toLocaleString("en-IN")}. Later price drift will be blocked.`,
      });
    },
    [pushToast]
  );

  const simulateRateDrift = useCallback(async () => {
    const qId = lockedQuote?.quote_id ?? "QT-1001-A";
    const base = lockedQuote?.locked_total_inr ?? 38250;
    let res = await sutraApi.lockQuote(qId, base + 2400);
    // If the quote was only seeded in UI state and not yet locked in SQLite,
    // the first POST creates the lock (200); the immediate second POST triggers 409 drift.
    if (!res.driftAlert) {
      res = await sutraApi.lockQuote(qId, base + 2400);
    }
    if (res.driftAlert) {
      setRateDriftAlert(res.driftAlert);
    }
    setDriftResolution(null);
    setDriftDismissed(false);
    pushToast({
      tone: "conflict",
      title: "Rate-drift blocked (409)",
      detail: "+₹2,400 destination handling increase rejected automatically.",
    });
  }, [lockedQuote, pushToast]);

  const keepLockedPrice = useCallback(() => {
    setDriftDismissed(true);
    setDriftResolution(
      `Locked quote of ₹${(lockedQuote?.locked_total_inr ?? 38250).toLocaleString("en-IN")} enforced; +₹2,400 surcharge rejected (logged in LSP variance score).`,
    );
    pushToast({
      tone: "verified",
      title: "Locked quote enforced",
      detail: `₹${(lockedQuote?.locked_total_inr ?? 38250).toLocaleString("en-IN")} remains binding; variance score flagged.`,
    });
  }, [lockedQuote, pushToast]);

  const routeDriftToBuyer = useCallback(() => {
    const base = lockedQuote?.locked_total_inr ?? 38250;
    const delta = rateDriftAlert?.delta_inr ?? 2400;
    setDriftDismissed(true);
    setDriftResolution(
      `Exporter base (₹${base.toLocaleString("en-IN")}) protected; +₹${delta.toLocaleString("en-IN")} destination congestion delta routed to Buyer Seat (/c/demo) per Incoterm.`,
    );
    pushToast({
      tone: "lens",
      title: "Surcharge routed to Buyer Seat (/c/demo)",
      detail: `Exporter base ₹${base.toLocaleString("en-IN")} stays locked; Buyer approves destination congestion directly.`,
    });
  }, [lockedQuote, rateDriftAlert, pushToast]);

  const approveDriftAddendum = useCallback(() => {
    const base = lockedQuote?.locked_total_inr ?? 38250;
    const delta = rateDriftAlert?.delta_inr ?? 2400;
    const nextTotal = base + delta;
    setLockedQuote((prev) =>
      prev
        ? { ...prev, locked_total_inr: nextTotal }
        : { ...SEED_QUOTE_LOCK, locked_total_inr: nextTotal },
    );
    setDriftDismissed(true);
    setDriftResolution(
      `Explicit exporter addendum approved with port notice proof: updated locked quote to ₹${nextTotal.toLocaleString("en-IN")}.`,
    );
    pushToast({
      tone: "zari",
      title: "Formal addendum approved",
      detail: `Locked quote explicitly updated to ₹${nextTotal.toLocaleString("en-IN")} in audit log.`,
    });
  }, [lockedQuote, rateDriftAlert, pushToast]);

  const acceptBaton = useCallback(
    (role: LensRole) => {
      setBatonChairs((prev) =>
        prev.map((chair) =>
          chair.role === role
            ? {
                ...chair,
                status: "accepted",
                accepted_at: new Date().toISOString(),
              }
            : chair
        )
      );
      if (role === "customs_broker") {
        setShipments((prev) =>
          prev.map((s) =>
            s.shipment_id === "SHP-1001"
              ? { ...s, baton_note: "Accepted just now" }
              : s
          )
        );
        setEvents((prev) => [
          {
            event_id: `EVT-${Date.now()}`,
            event_type: "BATON_ACCEPTED",
            source_agent: "global-customs-assist",
            target_agent: "exporter-workspace",
            shipment_id: "SHP-1001",
            summary: "Meera (Global Customs Assist) accepted the Two-Key Baton with evidence.",
            time_label: "Now",
            tone: "verified",
            payload: { role },
            telemetry: {
              execution_mode: "deterministic",
              model_name: "none",
              tokens_in: 0,
              tokens_out: 0,
              estimated_cost_usd: 0,
              rule_hit: "two_key_baton_accept",
            },
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      pushToast({
        tone: "verified",
        title: "Two-Key Baton accepted",
        detail: "Handoff recorded with timestamped evidence.",
      });
    },
    [pushToast]
  );

  const requestRecount = useCallback(() => {
    setChaseMessagesSaved((n) => n + 1);
    setEvents((prev) => [
      {
        event_id: `EVT-${Date.now()}`,
        event_type: "RECOUNT_REQUESTED",
        source_agent: "conflict-radar",
        target_agent: "safestore-cfs",
        shipment_id: "SHP-1001",
        summary: "Recount request sent to SafeStore CFS (WhatsApp + Logi-Sys).",
        time_label: "Now",
        tone: "zari",
        payload: { expected: 20, received: 18 },
        telemetry: {
          execution_mode: "deterministic",
          model_name: "none",
          tokens_in: 0,
          tokens_out: 0,
          estimated_cost_usd: 0,
          rule_hit: "automated_cfs_recount",
        },
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast({
      tone: "zari",
      title: "Recount requested from SafeStore CFS",
      detail: "WhatsApp + Logi-Sys ping dispatched. Dispatch stays frozen until matched.",
    });
  }, [pushToast]);

  const resolveConflict = useCallback(
    async (conflictId: string, status: ConflictStatus, note: string) => {
      await sutraApi.resolveConflict(conflictId, status, note, 18);
      setConflicts((prev) =>
        prev.map((c) =>
          c.conflict_id === conflictId ? { ...c, status, resolution_note: note } : c
        )
      );
      setTickets((prev) =>
        prev.map((t) =>
          t.ticket_id === "TKT-1001-01"
            ? { ...t, status: "resolved", resolution_note: note }
            : t
        )
      );
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === "ms-4"
            ? { ...m, state: "done", subtitle: `SafeStore confirmed tally (${note}).` }
            : m
        )
      );
      pushToast({
        tone: "verified",
        title: "Carton conflict resolved",
        detail: note,
      });
    },
    [pushToast]
  );

  const submitDriverTally = useCallback(
    async (
      vehicleNo: string,
      cartonCount: number,
      condition: "good" | "damaged" | "short"
    ) => {
      await sutraApi.submitGuestTally(liveDriverToken, {
        vehicle_no: vehicleNo,
        package_count: cartonCount,
        condition,
        captured_at: new Date().toISOString(),
        client_seq_id: `seq-${Date.now()}`,
      });
      const mismatch = cartonCount !== 18;
      if (mismatch) {
        setConflicts((prev) =>
          prev.map((c) =>
            c.conflict_id === "CNF-1001-01"
              ? {
                  ...c,
                  value_a: cartonCount,
                  status: "open",
                }
              : c
          )
        );
      } else {
        setConflicts((prev) =>
          prev.map((c) =>
            c.conflict_id === "CNF-1001-01"
              ? {
                  ...c,
                  value_a: cartonCount,
                  status: "resolved_by_edit",
                  resolution_note: "Driver tally matched SafeStore 18 cartons",
                }
              : c
          )
        );
      }
      setEvents((prev) => [
        {
          event_id: `EVT-${Date.now()}`,
          event_type: "GUEST_TALLY_SUBMITTED",
          source_agent: "magic-link-transporter",
          target_agent: "conflict-radar",
          shipment_id: "SHP-1001",
          summary: `Ramesh handed over ${cartonCount} cartons in ${vehicleNo} (3-tap).`,
          time_label: "Now",
          tone: mismatch ? "conflict" : "verified",
          payload: { vehicle_no: vehicleNo, cartons: cartonCount },
          telemetry: {
            execution_mode: "deterministic",
            model_name: "none",
            tokens_in: 0,
            tokens_out: 0,
            estimated_cost_usd: 0,
            rule_hit: "three_tap_driver_tally",
          },
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      pushToast({
        tone: mismatch ? "conflict" : "verified",
        title: mismatch
          ? `Handover recorded (${cartonCount} vs 18)`
          : "Handover matched (18 cartons)",
        detail: mismatch
          ? "Conflict stays open until pickup and CFS counts match."
          : "Carton conflict cleared automatically.",
      });
      return { conflictCreated: mismatch };
    },
    [liveDriverToken, pushToast]
  );

  const sightDocument = useCallback(
    async (docId: string) => {
      await sutraApi.sightDocument(docId);
      setDocuments((prev) =>
        prev.map((d) =>
          d.doc_id === docId
            ? {
                ...d,
                sight_status: "sighted",
                badge_label: "Sighted",
                sighted_by: "Meera · Global Customs",
                sighted_at: "Just now",
              }
            : d
        )
      );
      pushToast({
        tone: "verified",
        title: "Sight receipt logged",
        detail: "Document marked as sighted with timestamp.",
      });
    },
    [pushToast]
  );

  const revokeTransportExtract = useCallback(async () => {
    await sutraApi.revokeGuestToken(liveDriverToken);
    setTransportExtract((prev) => ({
      ...prev,
      revoked: true,
      opened_status: "Access revoked",
    }));
    pushToast({
      tone: "conflict",
      title: "Access revoked",
      detail: "Western Road Cargo can no longer open the transport extract or /g/demo.",
    });
  }, [liveDriverToken, pushToast]);

  const restoreTransportExtract = useCallback(() => {
    setTransportExtract((prev) => ({
      ...prev,
      revoked: false,
      opened_status: "Not yet opened",
    }));
    pushToast({
      tone: "verified",
      title: "Magic link re-issued",
      detail: "Price-free transport extract access restored.",
    });
  }, [pushToast]);

  const fixShippingBillTotal = useCallback(() => {
    setPreCustomsRows((prev) =>
      prev.map((row) =>
        row.check === "Total"
          ? { ...row, shipping_bill: "4,850.00", status: "match" }
          : row
      )
    );
    setDocuments((prev) =>
      prev.map((d) =>
        d.doc_id === "DOC-1001-INV" ? { ...d, has_mismatch: false } : d
      )
    );
    setTickets((prev) =>
      prev.map((t) =>
        t.ticket_id === "TKT-1001-02"
          ? { ...t, status: "resolved", resolution_note: "Meera corrected shipping bill to USD 4,850.00" }
          : t
      )
    );
    pushToast({
      tone: "verified",
      title: "Correction sent to Meera",
      detail: "Shipping bill updated from USD 4,580.00 to USD 4,850.00. 5/5 checks pass.",
    });
  }, [pushToast]);

  const dispatchRfqs = useCallback(
    async (partnerIds: string[], channels: ChannelType[], dueLabel: string) => {
      await sutraApi.dispatchOneClickRfq("SHP-1001", partnerIds, channels);
      setRequestQuotesOpen(false);
      setQuotes((prev) => {
        const existingByLsp = new Map(prev.map((q) => [q.lsp_id, q]));
        const nextQuotes: NormalizedQuote[] = [];
        for (let idx = 0; idx < partnerIds.length; idx += 1) {
          const pid = partnerIds[idx];
          const existing = existingByLsp.get(pid);
          if (existing) {
            nextQuotes.push(existing);
            continue;
          }
          const lsp = lsps.find((l) => l.lsp_id === pid);
          if (!lsp) continue;
          const ocean = 16500 + ((idx * 1750) % 4500);
          const originThc = 4100 + ((idx * 300) % 900);
          const blFee = 3200 + ((idx * 400) % 1200);
          const destThc = 9600 + ((idx * 850) % 2600);
          const docFee = 2200 + ((idx * 250) % 800);
          const totalInr = ocean + originThc + blFee + destThc + docFee;
          const totalClearances = Object.values(lsp.hs_track_records ?? {}).reduce(
            (s, n) => s + n,
            0,
          );
          nextQuotes.push({
            quote_id: `QT-${pid.slice(-4)}-${Date.now().toString().slice(-3)}`,
            shipment_id: "SHP-1001",
            lsp_id: lsp.lsp_id,
            lsp_name: lsp.company_name,
            initials: lsp.initials ?? lsp.company_name.slice(0, 2).toUpperCase(),
            avatar_color: lsp.avatar_color ?? "#3DDBC0",
            location_label: lsp.location_label ?? lsp.service_category,
            source_channel: lsp.preferred_channel,
            original_currency: "INR",
            ocean_freight_inr: ocean,
            origin_thc_inr: originThc,
            bl_fee_inr: blFee,
            destination_thc_inr: destThc,
            documentation_inr: docFee,
            freight_amount: ocean,
            local_charges: originThc + blFee + destThc,
            customs_fee: docFee,
            total_original: totalInr,
            total_inr: totalInr,
            total_usd: Math.round((totalInr / 88.6) * 100) / 100,
            quote_variance_pct: lsp.quote_variance_pct,
            expected_final_inr: Math.round(totalInr * (1 + lsp.quote_variance_pct / 100)),
            free_detention_days: lsp.free_detention_days,
            transit_days: 5 + (idx % 3),
            hs_clearances: totalClearances || 45,
            on_time_pct: Math.round(lsp.on_time_rate * 100),
            notes: `Live RFQ response (${lsp.quote_variance_pct}% avg variance)`,
          });
        }
        return nextQuotes.length > 0 ? nextQuotes : prev;
      });
      setTotalEventsCount((n) => n + partnerIds.length);
      setEvents((prev) => [
        {
          event_id: `EVT-${Date.now()}`,
          event_type: "ONE_CLICK_RFQ_DISPATCHED",
          source_agent: "channel-dispatch-agent",
          target_agent: "partner-matcher-agent",
          shipment_id: "SHP-1001",
          summary: `Sent ${partnerIds.length} price-free RFQs via Logi-Sys, Gmail & WhatsApp (due ${dueLabel}).`,
          time_label: "Now",
          tone: "zari",
          payload: { partnerIds, channels },
          telemetry: {
            execution_mode: "deterministic",
            model_name: "none",
            tokens_in: 0,
            tokens_out: 0,
            estimated_cost_usd: 0,
            rule_hit: "one_click_rfq_dispatch",
          },
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      pushToast({
        tone: "verified",
        title: `Sent ${partnerIds.length} RFQ requests`,
        detail: "Invoice value and buyer details were stripped automatically.",
      });
    },
    [pushToast]
  );

  return (
    <WorkspaceContext
      value={{
        backendLive,
        currency,
        fxRates,
        fxSource,
        setCurrency,
        shipments,
        activeShipment,
        refreshShipments,
        addShipment,
        lsps,
        selectedPartnerIds,
        togglePartnerSelection,
        clearPartnerSelection,
        quotes,
        quoteLocked,
        lockedQuote,
        rateDriftAlert,
        driftDismissed,
        driftResolution,
        awardAndLockQuote,
        simulateRateDrift,
        keepLockedPrice,
        routeDriftToBuyer,
        approveDriftAddendum,
        batonChairs,
        acceptBaton,
        milestones,
        conflicts,
        isDispatchFrozen,
        requestRecount,
        resolveConflict,
        submitDriverTally,
        reverseClock,
        documents,
        preCustomsRows,
        transportExtract,
        sightDocument,
        revokeTransportExtract,
        restoreTransportExtract,
        fixShippingBillTotal,
        tickets,
        events,
        totalEventsCount,
        deterministicPct,
        totalCostUsd,
        chaseMessagesSaved,
        requestQuotesOpen,
        setRequestQuotesOpen,
        dispatchRfqs,
        newShipmentOpen,
        setNewShipmentOpen,
        toast,
        pushToast,
        clearToast,
      }}
    >
      {children}
    </WorkspaceContext>
  );
}

export function useWorkspace() {
  const ctx = use(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
