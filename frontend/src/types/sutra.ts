export type ServiceCategory =
  | "freight_forwarder"
  | "customs_broker"
  | "transporter"
  | "shipping_line"
  | "warehouse";

export type Incoterm =
  | "EXW"
  | "FCA"
  | "FAS"
  | "FOB"
  | "CFR"
  | "CIF"
  | "CPT"
  | "CIP"
  | "DAP"
  | "DPU"
  | "DDP";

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
export type ConflictStatus =
  | "open"
  | "resolved_by_edit"
  | "resolved_by_short_ship"
  | "waived";
export type BatonStatus = "empty" | "offered" | "accepted" | "released";

export interface CargoItem {
  description: string;
  hs_code: string;
  quantity: number;
  cartons: number;
  net_weight_kg: number;
  gross_weight_kg: number;
  unit_price?: number;
  line_total?: number;
}

export interface ShipmentRecord {
  shipment_id: string;
  exporter_name: string;
  origin_locode: string;
  origin_name?: string;
  destination_locode: string;
  destination_name?: string;
  incoterm: Incoterm;
  currency: Currency;
  container_type: string;
  items: CargoItem[];
  invoice_total?: number;
  required_services: ServiceCategory[];
  status: ShipmentStatus;
  stage_label?: string;
  cutoff_label?: string;
  baton_holder?: string;
  baton_note?: string;
  available_docs: string[];
  assigned_lsps: Record<string, string>;
}

export interface LSPProfile {
  lsp_id: string;
  company_name: string;
  initials: string;
  avatar_color: string;
  location_label: string;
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
  highlights: string[];
  ruled_out_reason?: string;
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
  initials: string;
  avatar_color: string;
  location_label: string;
  source_channel: ChannelType;
  original_currency: Currency;
  ocean_freight_inr: number;
  origin_thc_inr: number;
  bl_fee_inr: number;
  destination_thc_inr: number;
  destination_thc_note?: string;
  documentation_inr: number;
  freight_amount: number;
  local_charges: number;
  customs_fee: number;
  total_original: number;
  total_inr: number;
  total_usd: number;
  quote_variance_pct: number;
  expected_final_inr: number;
  free_detention_days: number;
  transit_days: number;
  hs_clearances: number;
  on_time_pct: number;
  is_lowest_expected?: boolean;
  valid_until?: string | null;
  notes?: string | null;
}

export interface TransportExtract {
  shipment_id: string;
  minted_note: string;
  shipper_name: string;
  pickup_address: string;
  delivery_address: string;
  total_packages: number;
  gross_weight_kg: number;
  contents: string;
  handling_notes: string;
  shared_with: string;
  opened_status: string;
  revoked?: boolean;
  ready_at?: string | null;
}

export interface BatonChair {
  role: LensRole;
  initials: string;
  avatar_color: string;
  org_name: string;
  role_subtitle: string;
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
  value_a: number;
  author_a: string;
  time_a: string;
  value_b: number;
  author_b: string;
  time_b: string;
  status: ConflictStatus;
  resolution_note?: string | null;
  created_at: string;
}

export interface QuoteLockRecord {
  quote_id: string;
  shipment_id: string;
  lsp_id: string;
  lsp_name: string;
  locked_total_inr: number;
  inclusions: string[];
  locked_at: string;
}

export interface QuoteDriftAlert {
  quote_id: string;
  shipment_id: string;
  locked_total_inr: number;
  attempted_total_inr: number;
  delta_inr: number;
  drift_pct: number;
  is_blocked: boolean;
  message: string;
}

export interface DocumentItem {
  doc_id: string;
  shipment_id: string;
  doc_type: string;
  title: string;
  subtitle: string;
  version: number;
  sight_status: DocumentSightStatus;
  badge_label: string;
  has_mismatch?: boolean;
  shared_with_roles: LensRole[];
  sighted_by?: string | null;
  sighted_at?: string | null;
}

export interface PreCustomsRow {
  check: string;
  invoice: string;
  packing_list: string;
  shipping_bill: string;
  status: "match" | "mismatch";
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
  deadline_label: string;
  deadline_ist: string;
  buffer_hours: number;
  status: "completed" | "active" | "pending";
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

export interface OutboundDispatchReceipt {
  dispatch_id: string;
  shipment_id: string;
  lsp_id: string;
  lsp_name: string;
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
  summary: string;
  time_label: string;
  tone: "conflict" | "verified" | "lens" | "zari";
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
  primary_action: string;
  resolution_note?: string | null;
  telemetry: CostTelemetry;
  created_at: string;
}

export interface MilestoneEntry {
  id: string;
  title: string;
  subtitle: string;
  date_label: string;
  state: "done" | "conflict" | "upcoming";
  notes?: {
    id: string;
    tone: "lens" | "verified" | "zari";
    text: string;
  }[];
}
