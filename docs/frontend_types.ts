/**
 * Auto-aligned TypeScript contracts generated from `backend/schemas/`.
 * Owned by Orchestrator (@mihirkamat03). Frontend (@Shivangi1224) can import these directly.
 */

export type ServiceCategory =
  | "freight_forwarder"
  | "customs_broker"
  | "transporter"
  | "shipping_line"
  | "warehouse";

export type Incoterm =
  | "EXW" | "FCA" | "FAS" | "FOB" | "CFR" | "CIF" | "CPT" | "CIP" | "DAP" | "DPU" | "DDP";

export type Currency = "INR" | "USD" | "EUR" | "AED" | "GBP" | "SGD";

export type ChannelType =
  | "xportpro"
  | "logisys_webhook"
  | "logisys_csv"
  | "email"
  | "whatsapp"
  | "magic_link";

export type ShipmentStatus =
  | "RFQ_SENT"
  | "QUOTE_ACCEPTED"
  | "BOOKED"
  | "CARTING"
  | "CUSTOMS_FILED"
  | "LEO_GRANTED"
  | "GATE_IN"
  | "VESSEL_SAILED"
  | "DELIVERED";

export type ExecutionMode = "deterministic" | "llm_fast" | "llm_reasoning";
export type TicketSeverity = "info" | "warning" | "blocking";
export type TicketStatus = "open" | "in_progress" | "resolved" | "escalated";

export type LensRole =
  | "exporter"
  | "transporter"
  | "customs_broker"
  | "freight_forwarder"
  | "warehouse"
  | "buyer_guest"
  | "admin";

export type DocumentSightStatus = "private" | "shared" | "sighted" | "superseded";
export type ConflictStatus = "open" | "resolved_by_edit" | "resolved_by_short_ship" | "waived";
export type BatonStatus = "empty" | "offered" | "accepted" | "released";

export interface CargoItem {
  description: string;
  hs_code: string;
  quantity: number;
  cartons: number;
  net_weight_kg: number;
  gross_weight_kg: number;
  unit_price: number;
  line_total: number;
}

export interface ShipmentRecord {
  shipment_id: string;
  exporter_name: string;
  origin_locode: string;
  destination_locode: string;
  incoterm: Incoterm;
  currency: Currency;
  container_type: string;
  items: CargoItem[];
  invoice_total: number;
  required_services: ServiceCategory[];
  status: ShipmentStatus;
  available_docs: string[];
  assigned_lsps: Record<string, string>;
}

export interface LSPProfile {
  lsp_id: string;
  company_name: string;
  service_category: ServiceCategory;
  supported_locodes: string[];
  trade_lanes: string[];
  cargo_specialties: string[];
  certifications: string[];
  hs_track_records: Record<string, number>;
  quote_variance_pct: number;
  free_detention_days: number;
  surcharges_itemized: boolean;
  avg_sla_score: number;
  on_time_rate: number;
  preferred_channel: ChannelType;
}

export interface PartnerMatchResult {
  lsp: LSPProfile;
  match_score: number;
  deterministic_reasons: string[];
  ai_tradeoff_summary?: string | null;
}

export interface NormalizedQuote {
  quote_id: string;
  shipment_id: string;
  lsp_id: string;
  lsp_name: string;
  source_channel: ChannelType;
  original_currency: Currency;
  freight_amount: number;
  local_charges: number;
  customs_fee: number;
  total_original: number;
  total_inr: number;
  total_usd: number;
  transit_days: number;
  valid_until?: string | null;
  notes?: string | null;
}

export interface TransportExtract {
  shipment_id: string;
  shipper_name: string;
  pickup_address: string;
  delivery_address: string;
  total_packages: number;
  gross_weight_kg: number;
  ready_at?: string | null;
  handling_notes?: string | null;
}

export interface BatonChair {
  role: LensRole;
  required: boolean;
  assigned_org_id?: string | null;
  assigned_person_name?: string | null;
  status: BatonStatus;
  offered_at?: string | null;
  accepted_at?: string | null;
}

export interface QuantityConflict {
  conflict_id: string;
  shipment_id: string;
  field_name: string;
  value_a: unknown;
  author_a: string;
  value_b: unknown;
  author_b: string;
  status: ConflictStatus;
  resolution_note?: string | null;
  created_at: string;
}

export interface QuoteLockRecord {
  quote_id: string;
  shipment_id: string;
  lsp_id: string;
  locked_total_inr: number;
  inclusions: string[];
  locked_at: string;
}

export interface QuoteDriftAlert {
  quote_id: string;
  shipment_id: string;
  locked_total_inr: number;
  attempted_total_inr: number;
  drift_pct: number;
  is_blocked: boolean;
  message: string;
}

export interface DocumentSightReceipt {
  doc_id: string;
  shipment_id: string;
  doc_type: string;
  version: number;
  sight_status: DocumentSightStatus;
  shared_with_roles: LensRole[];
  sighted_by?: string | null;
  sighted_at?: string | null;
}

export interface GuestTokenInfo {
  token: string;
  shipment_id: string;
  lens: LensRole;
  label: string;
  revoked: boolean;
  expires_at: string;
}

export interface GuestTallyUpdate {
  vehicle_no?: string | null;
  package_count: number;
  condition: "good" | "damaged" | "short";
  notes?: string | null;
  captured_at: string;
  client_seq_id?: string | null;
}

export interface ReverseClockStep {
  step_name: string;
  deadline_ist: string;
  buffer_hours: number;
  status: string;
  slip_hours: number;
  holiday_note?: string | null;
}

export interface PasteConfirmProposal {
  raw_text: string;
  proposed_fields: Record<string, unknown>;
  low_confidence_fields: string[];
  requires_human_confirmation: boolean;
}

export interface UserCurrencySettings {
  user_id: string;
  default_currency: Currency;
  fx_rates_to_inr: Record<string, number>;
  fx_source: string;
  updated_at: string;
}

export interface OneClickRFQRequest {
  shipment_id: string;
  service_categories: string[];
  max_providers_per_category: number;
  dispatch_via_channels: ChannelType[];
}

export interface OutboundDispatchReceipt {
  dispatch_id: string;
  shipment_id: string;
  lsp_id: string;
  channel: ChannelType;
  recipient: string;
  status: string;
  external_message_id?: string | null;
  sent_at: string;
}

export interface CostTelemetry {
  execution_mode: ExecutionMode;
  model_name: string;
  tokens_in: number;
  tokens_out: number;
  estimated_cost_usd: number;
  rule_hit?: string | null;
}

export interface AgentEvent {
  event_id: string;
  event_type: string;
  source_agent: string;
  target_agent: string;
  shipment_id: string;
  payload: Record<string, unknown>;
  telemetry: CostTelemetry;
  created_at: string;
}

export interface CoordinationTicket {
  ticket_id: string;
  shipment_id: string;
  title: string;
  description: string;
  created_by_agent: string;
  assigned_to_agent: string;
  severity: TicketSeverity;
  status: TicketStatus;
  resolution_note?: string | null;
  telemetry: CostTelemetry;
  created_at: string;
}
