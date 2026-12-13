import type {
  AgentEvent,
  ChannelType,
  ConflictStatus,
  CoordinationTicket,
  Currency,
  GuestTallyUpdate,
  GuestTokenInfo,
  LensRole,
  LSPProfile,
  OutboundDispatchReceipt,
  PasteConfirmProposal,
  QuantityConflict,
  QuoteDriftAlert,
  QuoteLockRecord,
  ShipmentRecord,
  TransportExtract,
  UserCurrencySettings,
} from "../types/sutra";
import {
  FX_RATES_TO_INR,
  SEED_CONFLICTS,
  SEED_DOCUMENTS,
  SEED_EVENTS,
  SEED_GUEST_TOKENS,
  SEED_LSPS,
  SEED_QUOTES,
  SEED_QUOTE_LOCK,
  SEED_RATE_DRIFT_ALERT,
  SEED_REVERSE_CLOCK,
  SEED_SHIPMENTS,
  SEED_TICKETS,
  SEED_TRANSPORT_EXTRACT,
} from "../data/seed";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function rawRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
      ...init,
    });
    if (!res.ok) {
      let payload: unknown = null;
      let message = `Request failed (${res.status})`;
      try {
        payload = await res.json();
        if (payload && typeof payload === "object" && "detail" in payload) {
          const d = (payload as { detail: unknown }).detail;
          if (typeof d === "string") message = d;
          else if (Array.isArray(d) && d.length > 0 && typeof d[0] === "object" && d[0] && "msg" in d[0]) {
            message = String((d[0] as { msg: unknown }).msg);
          } else if (d && typeof d === "object" && "errors" in d && Array.isArray((d as { errors: unknown }).errors)) {
            message = (d as { errors: unknown[] }).errors.map(String).join("; ");
          } else if (d && typeof d === "object" && "message" in d) {
            message = String((d as { message: unknown }).message);
          }
        }
      } catch {
        // ignore non-json
      }
      throw new ApiError(res.status, message, payload);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function withFallback<T>(
  remote: () => Promise<T>,
  fallback: () => T
): Promise<{ data: T; live: boolean }> {
  try {
    const data = await remote();
    return { data, live: true };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 409 || err.status === 403 || err.status === 422)) {
      throw err;
    }
    return { data: fallback(), live: false };
  }
}

export const sutraApi = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await rawRequest<{ status: string }>("/api/health");
      return res.status === "ok";
    } catch {
      return false;
    }
  },

  async listShipments(): Promise<{ data: ShipmentRecord[]; live: boolean }> {
    return withFallback(
      () => rawRequest<ShipmentRecord[]>("/api/shipments"),
      () => SEED_SHIPMENTS
    );
  },

  async createShipment(body: {
    exporter_name: string;
    origin_locode: string;
    destination_locode: string;
    incoterm: string;
    currency: string;
    container_type: string;
    items: Array<{
      description: string;
      hs_code: string;
      quantity: number;
      cartons: number;
      net_weight_kg: number;
      gross_weight_kg: number;
      unit_price: number;
      line_total: number;
    }>;
    invoice_total: number;
    required_services: string[];
  }): Promise<{ data: ShipmentRecord; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<ShipmentRecord>("/api/shipments", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      () => ({
        ...SEED_SHIPMENTS[0],
        shipment_id: `SHP-${Math.floor(1002 + Math.random() * 899)}`,
        exporter_name: body.exporter_name,
        origin_locode: body.origin_locode,
        destination_locode: body.destination_locode,
        incoterm: body.incoterm as ShipmentRecord["incoterm"],
        currency: body.currency as Currency,
        container_type: body.container_type,
        items: body.items,
        invoice_total: body.invoice_total,
        required_services: body.required_services as ShipmentRecord["required_services"],
        status: "RFQ_SENT",
        available_docs: [],
        assigned_lsps: {},
      })
    );
  },

  async createGuestToken(
    shipmentId = "SHP-1001",
    lens: LensRole = "transporter",
    label = "Western Road Cargo (Driver: Ramesh)"
  ): Promise<{ data: GuestTokenInfo; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<GuestTokenInfo>("/api/guest-tokens", {
          method: "POST",
          body: JSON.stringify({
            shipment_id: shipmentId,
            lens,
            label,
            expires_hours: 48,
          }),
        }),
      () => SEED_GUEST_TOKENS.demo
    );
  },

  async getShipmentLens(
    shipmentId: string,
    role: LensRole
  ): Promise<{ data: Record<string, unknown>; live: boolean }> {
    return withFallback(
      () => rawRequest<Record<string, unknown>>(`/api/shipments/${shipmentId}/lens/${role}`),
      () => {
        const s = SEED_SHIPMENTS.find((x) => x.shipment_id === shipmentId) ?? SEED_SHIPMENTS[0];
        const hidePrices = role === "transporter" || role === "warehouse" || role === "buyer_guest";
        return {
          shipment_id: s.shipment_id,
          lens_role: role,
          pricing_redacted: hidePrices,
          exporter_name: s.exporter_name,
          origin_locode: s.origin_locode,
          destination_locode: s.destination_locode,
          incoterm: s.incoterm,
          total_cartons: s.items.reduce((a, b) => a + b.cartons, 0),
          total_gross_weight_kg: s.items.reduce((a, b) => a + b.gross_weight_kg, 0),
          ...(hidePrices ? {} : { currency: s.currency, invoice_total: s.invoice_total }),
        };
      }
    );
  },

  async getTransportExtract(
    shipmentId: string
  ): Promise<{ data: TransportExtract; live: boolean }> {
    return withFallback(
      () => rawRequest<TransportExtract>(`/api/shipments/${shipmentId}/transport-extract`),
      () => SEED_TRANSPORT_EXTRACT
    );
  },

  async getReverseClock(shipmentId: string) {
    return withFallback(
      () => rawRequest(`/api/shipments/${shipmentId}/clock`),
      () => SEED_REVERSE_CLOCK
    );
  },

  async listConflicts(
    shipmentId: string
  ): Promise<{ data: QuantityConflict[]; live: boolean }> {
    return withFallback(
      () => rawRequest<QuantityConflict[]>(`/api/shipments/${shipmentId}/conflicts`),
      () => SEED_CONFLICTS
    );
  },

  async resolveConflict(
    conflictId: string,
    status: ConflictStatus,
    resolutionNote: string,
    revisedValue?: number
  ) {
    return withFallback(
      () =>
        rawRequest<QuantityConflict>(`/api/conflicts/${conflictId}/resolve`, {
          method: "POST",
          body: JSON.stringify({
            status,
            resolution_note: resolutionNote,
            revised_value: revisedValue,
          }),
        }),
      () => ({
        ...SEED_CONFLICTS[0],
        conflict_id: conflictId,
        status,
        resolution_note: resolutionNote,
      })
    );
  },

  async listLsps(params?: {
    origin?: string;
    destination?: string;
    category?: string;
    hs_prefix?: string;
    cert?: string;
    max_variance_pct?: number;
    q?: string;
  }): Promise<{ data: LSPProfile[]; live: boolean }> {
    const sp = new URLSearchParams();
    if (params?.origin) sp.set("origin", params.origin);
    if (params?.destination) sp.set("destination", params.destination);
    if (params?.category) sp.set("category", params.category);
    if (params?.hs_prefix) sp.set("hs_prefix", params.hs_prefix);
    if (params?.cert) sp.set("cert", params.cert);
    if (params?.max_variance_pct !== undefined) sp.set("max_variance_pct", String(params.max_variance_pct));
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return withFallback(
      () => rawRequest<LSPProfile[]>(`/api/lsps${qs ? `?${qs}` : ""}`),
      () => SEED_LSPS
    );
  },

  async searchAll(q: string): Promise<{
    data: {
      query: string;
      total: number;
      shipments: ShipmentRecord[];
      lsps: LSPProfile[];
      quotes: typeof SEED_QUOTES;
      documents: Array<{ doc_id: string; shipment_id: string; doc_type: string; sight_status: string }>;
      hs_codes: Array<{ hs_code: string; description: string; sector: string; chapter: string }>;
      ports: Array<{ locode: string; name: string; country: string; port_type: string; region: string }>;
    };
    live: boolean;
  }> {
    return withFallback(
      () => rawRequest(`/api/search?q=${encodeURIComponent(q)}`),
      () => {
        const tokens = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const matches = (text: string) =>
          tokens.length === 0 || tokens.every((t) => text.toLowerCase().includes(t));
        const shipments = SEED_SHIPMENTS.filter((s) =>
          matches(
            `${s.shipment_id} ${s.exporter_name} ${s.origin_locode} ${s.origin_name ?? ""} ${s.destination_locode} ${s.destination_name ?? ""} ${s.items.map((i) => `${i.description} ${i.hs_code}`).join(" ")}`
          )
        );
        const lsps = SEED_LSPS.filter((l) =>
          matches(
            `${l.lsp_id} ${l.company_name} ${l.service_category} ${l.supported_locodes.join(" ")} ${l.certifications.join(" ")} ${Object.keys(l.hs_track_records).join(" ")}`
          )
        );
        const quotes = SEED_QUOTES.filter((qt) =>
          matches(`${qt.quote_id} ${qt.shipment_id} ${qt.lsp_name} ${qt.notes ?? ""}`)
        );
        const documents = SEED_DOCUMENTS.filter((d) =>
          matches(`${d.doc_id} ${d.shipment_id} ${d.doc_type} ${d.title}`)
        );
        return {
          query: q,
          total: shipments.length + lsps.length + quotes.length + documents.length,
          shipments,
          lsps,
          quotes,
          documents,
          hs_codes: [],
          ports: [],
        };
      }
    );
  },

  async matchPartnersNlp(query: string, shipmentId = "SHP-1001", hsChapter?: string) {
    return withFallback(
      () =>
        rawRequest<{
          parsed_rfq: Record<string, unknown>;
          effective_hs?: string | null;
          telemetry?: {
            execution_mode: string;
            model_name: string;
            estimated_cost_usd: number;
          };
          understood_filters?: Record<string, unknown>;
          understood_chips?: string[];
          matches: Array<{
            lsp: LSPProfile;
            match_score: number;
            deterministic_reasons?: string[];
            ai_tradeoff_summary?: string | null;
          }>;
          disqualified?: Array<{
            lsp_id: string;
            company_name: string;
            reasons: string[];
          }>;
        }>("/api/match/nlp", {
          method: "POST",
          body: JSON.stringify({ query, shipment_id: shipmentId, hs_chapter: hsChapter }),
        }),
      () => {
        const tokens = query.trim().toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
        const matched = SEED_LSPS.filter((l) => {
          const hay = `${l.lsp_id} ${l.company_name} ${l.service_category} ${l.supported_locodes.join(" ")} ${l.cargo_specialties.join(" ")} ${l.certifications.join(" ")} ${Object.keys(l.hs_track_records).join(" ")}`.toLowerCase();
          return tokens.length === 0 || tokens.some((t) => hay.includes(t));
        });
        const list = matched.length > 0 ? matched : SEED_LSPS;
        return {
          parsed_rfq: {},
          effective_hs: null as string | null,
          telemetry: {
            execution_mode: "deterministic",
            model_name: "none",
            estimated_cost_usd: 0,
          },
          understood_filters: {},
          understood_chips: query.trim() ? [`Keyword: ${query.trim()}`] : [],
          matches: list.map((lsp, idx) => ({
            lsp,
            match_score: Math.max(70, 96 - idx * 2),
          })),
          disqualified: [] as Array<{ lsp_id: string; company_name: string; reasons: string[] }>,
        };
      }
    );
  },

  async listQuotes(shipmentId: string) {
    return withFallback(
      () => rawRequest(`/api/shipments/${shipmentId}/quotes`),
      () => SEED_QUOTES
    );
  },

  async lockQuote(
    quoteId: string,
    attemptedTotalInr?: number
  ): Promise<{ data: QuoteLockRecord; live: boolean; driftAlert?: QuoteDriftAlert }> {
    try {
      const data = await rawRequest<QuoteLockRecord>(`/api/quotes/${quoteId}/lock`, {
        method: "POST",
        body: JSON.stringify({
          inclusions: SEED_QUOTE_LOCK.inclusions,
          attempted_total_inr: attemptedTotalInr,
        }),
      });
      return { data, live: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const body = err.detail as { detail?: Partial<QuoteDriftAlert> } | undefined;
        const serverAlert = body?.detail;
        const lockedInr = serverAlert?.locked_total_inr ?? SEED_QUOTE_LOCK.locked_total_inr;
        const attemptedInr =
          serverAlert?.attempted_total_inr ?? attemptedTotalInr ?? SEED_RATE_DRIFT_ALERT.attempted_total_inr;
        return {
          data: SEED_QUOTE_LOCK,
          live: true,
          driftAlert: {
            ...SEED_RATE_DRIFT_ALERT,
            quote_id: serverAlert?.quote_id ?? quoteId,
            shipment_id: serverAlert?.shipment_id ?? SEED_QUOTE_LOCK.shipment_id,
            locked_total_inr: lockedInr,
            attempted_total_inr: attemptedInr,
            delta_inr: Math.round(attemptedInr - lockedInr),
            drift_pct: serverAlert?.drift_pct ?? SEED_RATE_DRIFT_ALERT.drift_pct,
            is_blocked: true,
            message: serverAlert?.message ?? SEED_RATE_DRIFT_ALERT.message,
          },
        };
      }
      if (attemptedTotalInr && attemptedTotalInr > SEED_QUOTE_LOCK.locked_total_inr + 1) {
        return {
          data: SEED_QUOTE_LOCK,
          live: false,
          driftAlert: {
            ...SEED_RATE_DRIFT_ALERT,
            attempted_total_inr: attemptedTotalInr,
            delta_inr: attemptedTotalInr - SEED_QUOTE_LOCK.locked_total_inr,
          },
        };
      }
      return { data: SEED_QUOTE_LOCK, live: false };
    }
  },

  async dispatchOneClickRfq(
    shipmentId: string,
    partnerIds: string[],
    channels: ChannelType[]
  ): Promise<{ data: OutboundDispatchReceipt[]; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<OutboundDispatchReceipt[]>("/api/rfqs/one-click", {
          method: "POST",
          body: JSON.stringify({
            shipment_id: shipmentId,
            service_categories: ["freight_forwarder"],
            max_providers_per_category: partnerIds.length || 3,
            dispatch_via_channels: channels,
          }),
        }),
      () =>
        partnerIds.map((pid, idx) => {
          const lsp = SEED_LSPS.find((l) => l.lsp_id === pid) ?? SEED_LSPS[idx % SEED_LSPS.length];
          return {
            dispatch_id: `RFQ-${Date.now()}-${idx}`,
            shipment_id: shipmentId,
            lsp_id: lsp.lsp_id,
            lsp_name: lsp.company_name,
            channel: lsp.preferred_channel,
            recipient: lsp.company_name,
            status: "dispatched",
            sent_at: new Date().toISOString(),
          };
        })
    );
  },

  async sightDocument(docId: string, sightedBy = "Meera · Global Customs") {
    return withFallback(
      () =>
        rawRequest(`/api/documents/${docId}/sight`, {
          method: "POST",
          body: JSON.stringify({ sighted_by: sightedBy, role: "customs_broker" }),
        }),
      () => ({
        ...SEED_DOCUMENTS[2],
        doc_id: docId,
        sight_status: "sighted" as const,
        sighted_by: sightedBy,
        sighted_at: "Just now",
      })
    );
  },

  async revokeGuestToken(token: string) {
    return withFallback(
      () => rawRequest<{ token: string; revoked: boolean }>(`/api/guest-tokens/${token}`, { method: "DELETE" }),
      () => ({ token, revoked: true })
    );
  },

  async getGuestView(token: string): Promise<{
    guest: GuestTokenInfo;
    revoked: boolean;
    live: boolean;
  }> {
    try {
      const data = await rawRequest<{ guest: GuestTokenInfo }>(`/api/guest/${token}`);
      return { guest: data.guest, revoked: false, live: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        return {
          guest: { ...(SEED_GUEST_TOKENS[token] ?? SEED_GUEST_TOKENS.demo), revoked: true },
          revoked: true,
          live: true,
        };
      }
      const fallback = SEED_GUEST_TOKENS[token] ?? SEED_GUEST_TOKENS.demo;
      return { guest: fallback, revoked: fallback.revoked, live: false };
    }
  },

  async submitGuestTally(token: string, payload: GuestTallyUpdate) {
    return withFallback(
      () =>
        rawRequest(`/api/guest/${token}/tally`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      () => ({
        status: "recorded",
        idempotent: false,
        tally_id: `TLY-${Date.now()}`,
        shipment_id: "SHP-1001",
        package_count: payload.package_count,
        expected_cartons: 18,
        conflict: payload.package_count !== 18 ? SEED_CONFLICTS[0] : null,
      })
    );
  },

  async getCurrencySettings(refresh = false): Promise<{ data: UserCurrencySettings; live: boolean }> {
    return withFallback(
      () => rawRequest<UserCurrencySettings>(`/api/settings/currency${refresh ? "?refresh=true" : ""}`),
      () => ({
        user_id: "default_exporter",
        default_currency: "INR" as Currency,
        fx_rates_to_inr: FX_RATES_TO_INR,
        fx_source: "deterministic_fallback",
        updated_at: new Date().toISOString(),
      })
    );
  },

  async updateCurrencySettings(defaultCurrency: Currency, refreshFx = false) {
    return withFallback(
      () =>
        rawRequest<UserCurrencySettings>("/api/settings/currency", {
          method: "PUT",
          body: JSON.stringify({
            user_id: "default_exporter",
            default_currency: defaultCurrency,
            refresh_fx: refreshFx,
          }),
        }),
      () => ({
        user_id: "default_exporter",
        default_currency: defaultCurrency,
        fx_rates_to_inr: FX_RATES_TO_INR,
        fx_source: "deterministic_fallback",
        updated_at: new Date().toISOString(),
      })
    );
  },

  async pasteConfirm(rawText: string, shipmentId = "SHP-1001"): Promise<{ data: PasteConfirmProposal; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<PasteConfirmProposal>("/api/ai/paste-confirm", {
          method: "POST",
          body: JSON.stringify({ raw_text: rawText, shipment_id: shipmentId }),
        }),
      () => {
        const lower = rawText.toLowerCase();
        const cartonsMatch = rawText.match(/(\d+)\s*(?:ctns|cartons|boxes)/i);
        const cartons = cartonsMatch ? Number(cartonsMatch[1]) : 18;
        const status = lower.includes("leo")
          ? "LEO_GRANTED"
          : lower.includes("gate")
          ? "GATE_IN"
          : "CARTING";
        return {
          raw_text: rawText,
          proposed_fields: {
            shipment_id: shipmentId,
            milestone: status === "LEO_GRANTED" ? "Customs cleared (LEO)" : status === "GATE_IN" ? "Gate-in" : "Stuffed at CFS",
            cartons,
            shortfall: cartons < 20 ? `${20 - cartons} short of 20` : "Matches 20",
          },
          low_confidence_fields: [],
          requires_human_confirmation: true,
        };
      }
    );
  },

  async ingestWebhook(rawPayload: Record<string, unknown>, channel: ChannelType = "logisys_webhook"): Promise<{
    data: {
      status: string;
      kind: string;
      event_id: string;
      shipment_id: string;
      parsed: Record<string, unknown>;
      telemetry: {
        execution_mode: string;
        model_name: string;
        tokens_in: number;
        tokens_out: number;
        estimated_cost_usd: number;
        rule_hit?: string;
      };
    };
    live: boolean;
  }> {
    return withFallback(
      () =>
        rawRequest("/api/ingest/channel", {
          method: "POST",
          body: JSON.stringify({
            company_id: "LSP-FF-001",
            channel,
            shipment_id: "SHP-1001",
            raw_payload: rawPayload,
            idempotency_key: String(rawPayload.idempotency_key ?? `key-${Date.now()}`),
          }),
        }),
      () => ({
        status: "parsed",
        kind: "deterministic",
        event_id: `EVT-${Date.now()}`,
        shipment_id: String(rawPayload.job_no ?? "SHP-1001"),
        parsed: rawPayload,
        telemetry: {
          execution_mode: "deterministic",
          model_name: "none",
          tokens_in: 0,
          tokens_out: 0,
          estimated_cost_usd: 0,
          rule_hit: "workflow_mapping_store_cache",
        },
      })
    );
  },

  async listEvents(shipmentId?: string): Promise<{ data: AgentEvent[]; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<AgentEvent[]>(
          `/api/events${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`
        ),
      () => SEED_EVENTS
    );
  },

  async listTickets(shipmentId?: string): Promise<{ data: CoordinationTicket[]; live: boolean }> {
    return withFallback(
      () =>
        rawRequest<CoordinationTicket[]>(
          `/api/tickets${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`
        ),
      () => SEED_TICKETS
    );
  },

  async getTelemetrySummary() {
    return withFallback(
      () =>
        rawRequest<{ total_events: number; deterministic_pct: number; total_cost_usd: number }>(
          "/api/telemetry/summary"
        ),
      () => ({
        total_events: 41,
        deterministic_pct: 73,
        total_cost_usd: 0.004,
      })
    );
  },
};
