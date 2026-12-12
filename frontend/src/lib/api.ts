import type {
  AgentEvent,
  ChannelType,
  ConflictStatus,
  CoordinationTicket,
  Currency,
  DocumentSightReceipt,
  GuestTallyUpdate,
  GuestTokenInfo,
  LSPProfile,
  LensRole,
  NormalizedQuote,
  OneClickRFQRequest,
  OutboundDispatchReceipt,
  PartnerMatchResult,
  PasteConfirmProposal,
  QuantityConflict,
  QuoteDriftAlert,
  QuoteLockRecord,
  ReverseClockStep,
  ServiceCategory,
  ShipmentRecord,
  ShipmentStatus,
  TransportExtract,
  UserCurrencySettings,
} from "@contracts/frontend_types";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let payload: unknown = null;
    let message = `Request failed (${res.status})`;
    try {
      payload = await res.json();
      if (payload && typeof payload === "object" && "detail" in payload) {
        const detail = (payload as { detail: unknown }).detail;
        if (typeof detail === "string") {
          message = detail;
        } else if (detail && typeof detail === "object" && "message" in detail) {
          message = String((detail as { message: unknown }).message);
        }
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiError(res.status, message, payload);
  }

  return (await res.json()) as T;
}

export interface TelemetrySummary {
  total_events: number;
  deterministic_pct: number;
  total_cost_usd: number;
}

export interface CapabilityEntry {
  lsp_id: string;
  company_name: string;
  service_category: ServiceCategory;
  eligible: boolean;
  disqualification_reasons: string[];
  hs_track_records: Record<string, number>;
  quote_variance_pct: number;
}

export interface CapabilityCheckResponse {
  eligible_count: number;
  disqualified_count: number;
  eligible: CapabilityEntry[];
  disqualified: CapabilityEntry[];
}

export interface PassportLensResponse {
  shipment_id: string;
  lens_role: LensRole;
  pricing_redacted: boolean;
  exporter_name: string;
  origin_locode: string;
  destination_locode: string;
  incoterm: string;
  container_type: string;
  status: ShipmentStatus;
  total_cartons: number;
  total_net_weight_kg: number;
  total_gross_weight_kg: number;
  items: Array<{
    description: string;
    hs_code: string;
    quantity: number;
    cartons: number;
    net_weight_kg: number;
    gross_weight_kg: number;
    unit_price?: number;
    line_total?: number;
  }>;
  available_docs: string[];
  assigned_lsps: Record<string, string>;
  baton_chairs: Array<{
    role: LensRole;
    required: boolean;
    assigned_org_id?: string | null;
    assigned_person_name?: string | null;
    status: "empty" | "offered" | "accepted" | "released";
    offered_at?: string | null;
    accepted_at?: string | null;
  }>;
  sight_receipts: DocumentSightReceipt[];
  conflicts: QuantityConflict[];
  currency?: Currency;
  invoice_total?: number;
  transport_extract?: TransportExtract;
}

export interface GuestViewResponse {
  guest: GuestTokenInfo;
  passport: PassportLensResponse;
}

export interface GuestTallyResponse {
  status: string;
  idempotent: boolean;
  tally_id: string;
  shipment_id: string;
  package_count: number;
  expected_cartons?: number;
  conflict: QuantityConflict | null;
}

export interface PortRef {
  locode: string;
  name: string;
  country: string;
  port_type: string;
  region: string;
}

export interface HsCodeRef {
  hs_code: string;
  description: string;
  sector: string;
  chapter: string;
}

export const api = {
  getHealth: () => request<{ status: string }>("/api/health"),

  // Shipments
  listShipments: () => request<ShipmentRecord[]>("/api/shipments"),
  getShipment: (id: string) => request<ShipmentRecord>(`/api/shipments/${id}`),
  createShipment: (body: {
    exporter_name: string;
    origin_locode: string;
    destination_locode: string;
    incoterm: string;
    currency: Currency;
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
    required_services: ServiceCategory[];
  }) =>
    request<ShipmentRecord>("/api/shipments", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateMilestone: (
    shipmentId: string,
    body: {
      shipment_id: string;
      target_status: ShipmentStatus;
      actor_role: ServiceCategory;
      source_channel: ChannelType;
      document_refs: string[];
      notes?: string;
    },
  ) =>
    request<ShipmentRecord>(`/api/shipments/${shipmentId}/milestones`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // LSPs & Discovery
  listLsps: (params?: {
    origin?: string;
    destination?: string;
    category?: ServiceCategory;
    hs_prefix?: string;
    cert?: string;
    max_variance_pct?: number;
    surcharges_itemized?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params?.origin) sp.set("origin", params.origin);
    if (params?.destination) sp.set("destination", params.destination);
    if (params?.category) sp.set("category", params.category);
    if (params?.hs_prefix) sp.set("hs_prefix", params.hs_prefix);
    if (params?.cert) sp.set("cert", params.cert);
    if (params?.max_variance_pct !== undefined)
      sp.set("max_variance_pct", String(params.max_variance_pct));
    if (params?.surcharges_itemized !== undefined)
      sp.set("surcharges_itemized", String(params.surcharges_itemized));
    const q = sp.toString();
    return request<LSPProfile[]>(`/api/lsps${q ? `?${q}` : ""}`);
  },

  checkCapabilityGraph: (params?: {
    origin?: string;
    destination?: string;
    category?: ServiceCategory;
    hs_prefix?: string;
    cert?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.origin) sp.set("origin", params.origin);
    if (params?.destination) sp.set("destination", params.destination);
    if (params?.category) sp.set("category", params.category);
    if (params?.hs_prefix) sp.set("hs_prefix", params.hs_prefix);
    if (params?.cert) sp.set("cert", params.cert);
    const q = sp.toString();
    return request<CapabilityCheckResponse>(
      `/api/lsps/capability-check${q ? `?${q}` : ""}`,
    );
  },

  matchPartners: (body: {
    shipment_id: string;
    origin_locode: string;
    destination_locode: string;
    service_category: ServiceCategory;
    container_type: string;
    cargo_category: string;
    required_certifications?: string[];
  }) =>
    request<PartnerMatchResult[]>("/api/match", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  matchPartnersNlp: (body: {
    query: string;
    shipment_id?: string;
    hs_chapter?: string;
  }) =>
    request<{
      parsed_rfq: {
        shipment_id: string;
        origin_locode: string;
        destination_locode: string;
        service_category: ServiceCategory;
        container_type: string;
        cargo_category: string;
      };
      telemetry: {
        execution_mode: string;
        model_name: string;
        estimated_cost_usd: number;
        rule_hit?: string | null;
      };
      matches: PartnerMatchResult[];
    }>("/api/match/nlp", {
      method: "POST",
      body: JSON.stringify({ shipment_id: "SHP-1001", ...body }),
    }),

  listShipmentQuotes: (shipmentId: string) =>
    request<NormalizedQuote[]>(`/api/shipments/${shipmentId}/quotes`),

  dispatchOneClickRfq: (body: OneClickRFQRequest) =>
    request<OutboundDispatchReceipt[]>("/api/rfqs/one-click", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  lockQuote: (
    quoteId: string,
    body?: { inclusions?: string[]; attempted_total_inr?: number },
  ) =>
    request<QuoteLockRecord>(`/api/quotes/${quoteId}/lock`, {
      method: "POST",
      body: JSON.stringify(body ?? { inclusions: [] }),
    }),

  // Sutra Cargo Passport, Lenses, Clock, Conflicts, Sight Receipts
  getShipmentLens: (shipmentId: string, role: LensRole) =>
    request<PassportLensResponse>(`/api/shipments/${shipmentId}/lens/${role}`),

  getTransportExtract: (shipmentId: string) =>
    request<TransportExtract>(`/api/shipments/${shipmentId}/transport-extract`),

  getReverseClock: (shipmentId: string) =>
    request<ReverseClockStep[]>(`/api/shipments/${shipmentId}/clock`),

  listConflicts: (shipmentId: string) =>
    request<QuantityConflict[]>(`/api/shipments/${shipmentId}/conflicts`),

  resolveConflict: (
    conflictId: string,
    body: {
      status: ConflictStatus;
      resolution_note: string;
      revised_value?: number;
    },
  ) =>
    request<QuantityConflict>(`/api/conflicts/${conflictId}/resolve`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  sightDocument: (
    docId: string,
    body?: { sighted_by: string; role?: LensRole },
  ) =>
    request<DocumentSightReceipt>(`/api/documents/${docId}/sight`, {
      method: "POST",
      body: JSON.stringify(body ?? { sighted_by: "Meera (Global Customs Assist)" }),
    }),

  verifyDocument: (body: {
    shipment_id: string;
    doc_type: string;
    hs_codes: string[];
    total_cartons: number;
    net_weight_kg: number;
    gross_weight_kg: number;
    invoice_total: number;
  }) =>
    request<{
      verified: boolean;
      shipment_id: string;
      doc_type: string;
      discrepancies: string[];
      ticket?: CoordinationTicket;
    }>("/api/documents/verify", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Magic-Link Guests
  createGuestToken: (body: {
    shipment_id: string;
    lens: LensRole;
    label: string;
    expires_hours?: number;
  }) =>
    request<GuestTokenInfo>("/api/guest-tokens", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  revokeGuestToken: (token: string) =>
    request<{ token: string; revoked: boolean }>(`/api/guest-tokens/${token}`, {
      method: "DELETE",
    }),

  getGuestView: (token: string) =>
    request<GuestViewResponse>(`/api/guest/${token}`),

  submitGuestTally: (token: string, body: GuestTallyUpdate) =>
    request<GuestTallyResponse>(`/api/guest/${token}/tally`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Live FX Settings
  getCurrencySettings: (refresh = false) =>
    request<UserCurrencySettings>(
      `/api/settings/currency${refresh ? "?refresh=true" : ""}`,
    ),

  updateCurrencySettings: (body: {
    user_id?: string;
    default_currency: Currency;
    refresh_fx?: boolean;
  }) =>
    request<UserCurrencySettings>("/api/settings/currency", {
      method: "PUT",
      body: JSON.stringify({ user_id: "default_exporter", ...body }),
    }),

  // Ambient Ingestion, Paste-Confirm, Softlink Export
  pasteConfirm: (body: {
    raw_text: string;
    company_id?: string;
    shipment_id?: string;
  }) =>
    request<PasteConfirmProposal>("/api/ai/paste-confirm", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  ingestChannel: (body: {
    company_id: string;
    shipment_id?: string;
    channel: ChannelType;
    raw_text?: string;
    raw_payload?: Record<string, unknown>;
  }) =>
    request<{
      status: string;
      event_id: string;
      shipment_id: string;
      parsed: Record<string, unknown>;
      telemetry: {
        execution_mode: string;
        model_name: string;
        estimated_cost_usd: number;
        rule_hit?: string | null;
      };
    }>("/api/ingest/channel", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  pushWhatsAppWebhook: (body: Record<string, unknown>) =>
    request<{
      status: string;
      event_id: string;
      shipment_id: string;
      parsed: Record<string, unknown>;
    }>("/api/webhooks/whatsapp", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  exportLogisysJson: (shipmentId: string) =>
    request<{ adapter: string; record: Record<string, unknown> }>(
      `/api/adapters/logisys/export/${shipmentId}?format=json`,
    ),

  // Events, Tickets, Telemetry
  listEvents: (shipmentId?: string) =>
    request<AgentEvent[]>(
      `/api/events${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`,
    ),

  listTickets: (shipmentId?: string) =>
    request<CoordinationTicket[]>(
      `/api/tickets${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`,
    ),

  getTelemetrySummary: () =>
    request<TelemetrySummary>("/api/telemetry/summary"),

  listPorts: () => request<PortRef[]>("/api/reference/ports"),
  listHsCodes: () => request<HsCodeRef[]>("/api/reference/hs-codes"),
};

export function isQuoteDriftDetail(
  detail: unknown,
): detail is { detail: QuoteDriftAlert } {
  return (
    Boolean(detail) &&
    typeof detail === "object" &&
    "detail" in (detail as Record<string, unknown>) &&
    typeof (detail as { detail: unknown }).detail === "object" &&
    (detail as { detail: Record<string, unknown> }).detail !== null &&
    "drift_pct" in (detail as { detail: Record<string, unknown> }).detail
  );
}
