import type { LSPProfile, ShipmentRecord, ShipmentStatus } from "../types/sutra";
import { SEED_LSPS, SEED_SHIPMENTS } from "../data/seed";

export const PORT_NAMES: Record<string, string> = {
  INNSA: "Nhava Sheva",
  INMUN: "Mundra",
  INMAA: "Chennai",
  INTKD: "Tughlakabad",
  INPAV: "Pipavav",
  INHAZ: "Hazira",
  INCOK: "Cochin",
  INKOL: "Kolkata",
  INVTZ: "Visakhapatnam",
  INTUT: "Tuticorin",
  INBOM: "Mumbai Air",
  INDEL: "Delhi Air",
  INBLR: "Bengaluru",
  DEHAM: "Hamburg",
  NLRTM: "Rotterdam",
  BEANR: "Antwerp",
  GBFXT: "Felixstowe",
  AEJEA: "Jebel Ali",
  SAJED: "Jeddah",
  OMSLL: "Salalah",
  USNYC: "New York",
  USLAX: "Los Angeles",
  SGSIN: "Singapore",
  CNSHA: "Shanghai",
  JPYOK: "Yokohama",
};

const STAGE_LABELS: Record<ShipmentStatus, string> = {
  RFQ_SENT: "Quotes requested",
  QUOTE_ACCEPTED: "Quote accepted",
  BOOKED: "Booking confirmed",
  CARTING: "Received at CFS",
  CUSTOMS_FILED: "Customs filed",
  LEO_GRANTED: "LEO granted",
  GATE_IN: "Gated in at port",
  VESSEL_SAILED: "On vessel",
  DELIVERED: "Delivered",
};

const CATEGORY_LABELS: Record<string, string> = {
  freight_forwarder: "Forwarder",
  customs_broker: "Customs agent",
  transporter: "Transporter",
  shipping_line: "Shipping line",
  warehouse: "Warehouse / CFS",
};

const AVATAR_COLORS = ["#3DDBC0", "#7C6CFF", "#F7B93E", "#60A5FA", "#34D399"];

export function enrichShipment(raw: ShipmentRecord): ShipmentRecord {
  const seedMatch = SEED_SHIPMENTS.find((s) => s.shipment_id === raw.shipment_id);
  const cartons = raw.items.reduce((acc, i) => acc + i.cartons, 0);
  const originName = raw.origin_name ?? PORT_NAMES[raw.origin_locode] ?? raw.origin_locode;
  const destName = raw.destination_name ?? PORT_NAMES[raw.destination_locode] ?? raw.destination_locode;

  return {
    ...seedMatch,
    ...raw,
    origin_name: originName,
    destination_name: destName,
    container_type: raw.container_type.includes("·")
      ? raw.container_type
      : `${raw.container_type} · ${cartons} cartons`,
    stage_label: raw.stage_label ?? seedMatch?.stage_label ?? STAGE_LABELS[raw.status] ?? raw.status,
    cutoff_label:
      raw.cutoff_label ??
      seedMatch?.cutoff_label ??
      (raw.status === "DELIVERED" ? "—" : "4d 12h"),
    baton_holder:
      raw.baton_holder ??
      seedMatch?.baton_holder ??
      (Object.keys(raw.assigned_lsps ?? {}).length > 0
        ? Object.values(raw.assigned_lsps)[0]
        : raw.exporter_name.split(",")[0]),
    baton_note:
      raw.baton_note ??
      seedMatch?.baton_note ??
      (raw.status === "RFQ_SENT"
        ? "Awaiting quotes"
        : raw.status === "DELIVERED"
        ? "Received and confirmed"
        : "Active on Cargo Passport"),
  };
}

export function enrichLsp(raw: LSPProfile, index = 0): LSPProfile {
  const seedMatch = SEED_LSPS.find((l) => l.lsp_id === raw.lsp_id);
  const words = raw.company_name.split(/\s+/).filter(Boolean);
  const computedInitials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : raw.company_name.slice(0, 2).toUpperCase();

  const primaryPort =
    PORT_NAMES[raw.supported_locodes[0]] ?? raw.supported_locodes[0] ?? "India";
  const computedLocation = `${CATEGORY_LABELS[raw.service_category] ?? raw.service_category} · ${primaryPort}`;

  const topHs = Object.entries(raw.hs_track_records ?? {}).sort((a, b) => b[1] - a[1])[0];
  const computedHighlights: string[] = [];
  if (topHs) {
    computedHighlights.push(`${topHs[1]} verified clearances under HS ${topHs[0]}`);
  }
  if (raw.surcharges_itemized) {
    computedHighlights.push(`Itemized surcharges · ${raw.free_detention_days} days free detention`);
  } else if (raw.trade_lanes?.length) {
    computedHighlights.push(`Active lanes: ${raw.trade_lanes.slice(0, 2).join(", ")}`);
  }

  return {
    ...raw,
    initials: raw.initials || seedMatch?.initials || computedInitials,
    avatar_color:
      raw.avatar_color ||
      seedMatch?.avatar_color ||
      AVATAR_COLORS[index % AVATAR_COLORS.length],
    location_label: raw.location_label || seedMatch?.location_label || computedLocation,
    highlights:
      raw.highlights?.length
        ? raw.highlights
        : seedMatch?.highlights?.length
        ? seedMatch.highlights
        : computedHighlights,
  };
}
