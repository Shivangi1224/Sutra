export class ApiError extends Error {
    status;
    detail;
    constructor(status, message, detail) {
        super(message);
        this.status = status;
        this.detail = detail;
    }
}
async function request(path, init) {
    const res = await fetch(path, {
        headers: {
            "Content-Type": "application/json",
            ...(init?.headers ?? {}),
        },
        ...init,
    });
    if (!res.ok) {
        let payload = null;
        let message = `Request failed (${res.status})`;
        try {
            payload = await res.json();
            if (payload && typeof payload === "object" && "detail" in payload) {
                const detail = payload.detail;
                if (typeof detail === "string") {
                    message = detail;
                }
                else if (detail && typeof detail === "object" && "message" in detail) {
                    message = String(detail.message);
                }
            }
        }
        catch {
            // ignore non-json error bodies
        }
        throw new ApiError(res.status, message, payload);
    }
    return (await res.json());
}
export const api = {
    getHealth: () => request("/api/health"),
    // Shipments
    listShipments: () => request("/api/shipments"),
    getShipment: (id) => request(`/api/shipments/${id}`),
    createShipment: (body) => request("/api/shipments", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    updateMilestone: (shipmentId, body) => request(`/api/shipments/${shipmentId}/milestones`, {
        method: "POST",
        body: JSON.stringify(body),
    }),
    // LSPs & Discovery
    listLsps: (params) => {
        const sp = new URLSearchParams();
        if (params?.origin)
            sp.set("origin", params.origin);
        if (params?.destination)
            sp.set("destination", params.destination);
        if (params?.category)
            sp.set("category", params.category);
        if (params?.hs_prefix)
            sp.set("hs_prefix", params.hs_prefix);
        if (params?.cert)
            sp.set("cert", params.cert);
        if (params?.max_variance_pct !== undefined)
            sp.set("max_variance_pct", String(params.max_variance_pct));
        if (params?.surcharges_itemized !== undefined)
            sp.set("surcharges_itemized", String(params.surcharges_itemized));
        const q = sp.toString();
        return request(`/api/lsps${q ? `?${q}` : ""}`);
    },
    checkCapabilityGraph: (params) => {
        const sp = new URLSearchParams();
        if (params?.origin)
            sp.set("origin", params.origin);
        if (params?.destination)
            sp.set("destination", params.destination);
        if (params?.category)
            sp.set("category", params.category);
        if (params?.hs_prefix)
            sp.set("hs_prefix", params.hs_prefix);
        if (params?.cert)
            sp.set("cert", params.cert);
        const q = sp.toString();
        return request(`/api/lsps/capability-check${q ? `?${q}` : ""}`);
    },
    matchPartners: (body) => request("/api/match", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    matchPartnersNlp: (body) => request("/api/match/nlp", {
        method: "POST",
        body: JSON.stringify({ shipment_id: "SHP-1001", ...body }),
    }),
    listShipmentQuotes: (shipmentId) => request(`/api/shipments/${shipmentId}/quotes`),
    dispatchOneClickRfq: (body) => request("/api/rfqs/one-click", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    lockQuote: (quoteId, body) => request(`/api/quotes/${quoteId}/lock`, {
        method: "POST",
        body: JSON.stringify(body ?? { inclusions: [] }),
    }),
    // Sutra Cargo Passport, Lenses, Clock, Conflicts, Sight Receipts
    getShipmentLens: (shipmentId, role) => request(`/api/shipments/${shipmentId}/lens/${role}`),
    getTransportExtract: (shipmentId) => request(`/api/shipments/${shipmentId}/transport-extract`),
    getReverseClock: (shipmentId) => request(`/api/shipments/${shipmentId}/clock`),
    listConflicts: (shipmentId) => request(`/api/shipments/${shipmentId}/conflicts`),
    resolveConflict: (conflictId, body) => request(`/api/conflicts/${conflictId}/resolve`, {
        method: "POST",
        body: JSON.stringify(body),
    }),
    sightDocument: (docId, body) => request(`/api/documents/${docId}/sight`, {
        method: "POST",
        body: JSON.stringify(body ?? { sighted_by: "Meera (Global Customs Assist)" }),
    }),
    verifyDocument: (body) => request("/api/documents/verify", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    // Magic-Link Guests
    createGuestToken: (body) => request("/api/guest-tokens", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    revokeGuestToken: (token) => request(`/api/guest-tokens/${token}`, {
        method: "DELETE",
    }),
    getGuestView: (token) => request(`/api/guest/${token}`),
    submitGuestTally: (token, body) => request(`/api/guest/${token}/tally`, {
        method: "POST",
        body: JSON.stringify(body),
    }),
    // Live FX Settings
    getCurrencySettings: (refresh = false) => request(`/api/settings/currency${refresh ? "?refresh=true" : ""}`),
    updateCurrencySettings: (body) => request("/api/settings/currency", {
        method: "PUT",
        body: JSON.stringify({ user_id: "default_exporter", ...body }),
    }),
    // Ambient Ingestion, Paste-Confirm, Softlink Export
    pasteConfirm: (body) => request("/api/ai/paste-confirm", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    ingestChannel: (body) => request("/api/ingest/channel", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    pushWhatsAppWebhook: (body) => request("/api/webhooks/whatsapp", {
        method: "POST",
        body: JSON.stringify(body),
    }),
    exportLogisysJson: (shipmentId) => request(`/api/adapters/logisys/export/${shipmentId}?format=json`),
    // Events, Tickets, Telemetry
    listEvents: (shipmentId) => request(`/api/events${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`),
    listTickets: (shipmentId) => request(`/api/tickets${shipmentId ? `?shipment_id=${encodeURIComponent(shipmentId)}` : ""}`),
    getTelemetrySummary: () => request("/api/telemetry/summary"),
    listPorts: () => request("/api/reference/ports"),
    listHsCodes: () => request("/api/reference/hs-codes"),
};
export function isQuoteDriftDetail(detail) {
    return (Boolean(detail) &&
        typeof detail === "object" &&
        "detail" in detail &&
        typeof detail.detail === "object" &&
        detail.detail !== null &&
        "drift_pct" in detail.detail);
}
