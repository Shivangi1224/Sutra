import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Lock, Mail, MessageCircle, Send, Webhook, X } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import type { ChannelType, Currency } from "../types/sutra";

interface PartnerOption {
  lsp_id: string;
  initials: string;
  color: string;
  name: string;
  meta: string;
  channel: ChannelType;
  channelLabel: string;
  channelNote: string;
}

const CHANNEL_META: Record<
  string,
  { channel: ChannelType; label: string; note: string }
> = {
  logisys_webhook: {
    channel: "logisys_webhook",
    label: "Logi-Sys webhook",
    note: "Lands in their system",
  },
  logisys_csv: {
    channel: "logisys_webhook",
    label: "Logi-Sys EDI",
    note: "Syncs to their ERP",
  },
  email: {
    channel: "email",
    label: "Gmail",
    note: "Replies come back here",
  },
  whatsapp: {
    channel: "whatsapp",
    label: "WhatsApp",
    note: "Reply with a number",
  },
};

export function RequestQuotesDialog() {
  const {
    requestQuotesOpen,
    setRequestQuotesOpen,
    activeShipment,
    lsps,
    selectedPartnerIds,
    currency,
    setCurrency,
    dispatchRfqs,
  } = useWorkspace();

  const partnerOptions = useMemo<PartnerOption[]>(() => {
    const chosen = lsps.filter((l) => selectedPartnerIds.includes(l.lsp_id));
    const pool =
      chosen.length > 0
        ? chosen
        : lsps.filter((l) => !l.ruled_out_reason).slice(0, 3);

    return pool.map((lsp) => {
      const ch = CHANNEL_META[lsp.preferred_channel] ?? CHANNEL_META.email;
      const totalClearances = Object.values(lsp.hs_track_records ?? {}).reduce(
        (sum, n) => sum + n,
        0,
      );
      return {
        lsp_id: lsp.lsp_id,
        initials:
          lsp.initials ??
          lsp.company_name
            .split(" ")
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase(),
        color: lsp.avatar_color ?? "#F7B93E",
        name: lsp.company_name,
        meta: `${lsp.location_label ?? lsp.service_category} · ${totalClearances} verified clearances`,
        channel: ch.channel,
        channelLabel: ch.label,
        channelNote: ch.note,
      };
    });
  }, [lsps, selectedPartnerIds]);

  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  useEffect(() => {
    if (requestQuotesOpen) {
      setCheckedIds(partnerOptions.map((p) => p.lsp_id));
    }
  }, [requestQuotesOpen, partnerOptions]);

  const [dueOption, setDueOption] = useState<"Tomorrow 12:00" | "Tue 10:00" | "Pick a time">(
    "Tue 10:00"
  );
  const [customDue, setCustomDue] = useState("Wed 11:00");
  const [sending, setSending] = useState(false);

  const togglePartner = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeDue = dueOption === "Pick a time" ? customDue : dueOption;
  const compareCurrencies: Currency[] = ["INR", "USD", "EUR", "AED"];

  const handleSend = async () => {
    if (checkedIds.length === 0 || sending) return;
    setSending(true);
    try {
      const channels = Array.from(
        new Set(
          partnerOptions
            .filter((p) => checkedIds.includes(p.lsp_id))
            .map((p) => p.channel),
        ),
      );
      await dispatchRfqs(checkedIds, channels, activeDue);
    } finally {
      setSending(false);
    }
  };

  const primaryItem = activeShipment?.items?.[0];
  const totalCartons = activeShipment?.items?.reduce((s, i) => s + i.cartons, 0) ?? 20;
  const totalWeight = activeShipment?.items?.reduce((s, i) => s + i.gross_weight_kg, 0) ?? 250;
  const whatsappPartners = partnerOptions.filter(
    (p) => checkedIds.includes(p.lsp_id) && p.channel === "whatsapp",
  );
  const emailPartners = partnerOptions.filter(
    (p) => checkedIds.includes(p.lsp_id) && p.channel === "email",
  );

  return (
    <Dialog.Root open={requestQuotesOpen} onOpenChange={setRequestQuotesOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-midnight/65 backdrop-blur-[2px] data-[state=open]:animate-in" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(94vw,660px)] max-h-[92vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white border border-border-light p-6 md:p-7 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-display text-3xl text-ink leading-none tracking-tight">
                Request quotes
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm text-muted-light">
                <span className="font-mono text-xs text-ink">
                  {activeShipment?.shipment_id ?? "SHP-1001"}
                </span>{" "}
                · {activeShipment?.exporter_name ?? "Exporter"}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="sutra-press sutra-focus flex h-9 w-9 items-center justify-center rounded-xl border border-border-light bg-ivory/60 text-ink hover:bg-ivory"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-5">
            <p className="text-xs font-semibold text-ink">Filled in from your shipment</p>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5">
                <p className="text-[11px] text-muted-light">Lane</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">
                  {activeShipment?.origin_locode ?? "INNSA"} →{" "}
                  {activeShipment?.destination_locode ?? "AEJEA"}
                </p>
              </div>
              <div className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5">
                <p className="text-[11px] text-muted-light">Cargo</p>
                <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
                  {totalCartons} cartons · {totalWeight} kg
                </p>
              </div>
              <div className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5">
                <p className="text-[11px] text-muted-light">HS code</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-ink">
                  {primaryItem?.hs_code ?? "61091000"}
                </p>
              </div>
              <div className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5 sm:col-span-2">
                <p className="text-[11px] text-muted-light">Terms</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">
                  {activeShipment?.incoterm ?? "FOB"} · {activeShipment?.container_type ?? "20GP"}
                </p>
              </div>
              <div className="rounded-xl border border-border-light bg-ivory-surface px-3.5 py-2.5">
                <p className="text-[11px] text-muted-light">Ready</p>
                <p className="mt-0.5 text-sm font-semibold text-ink">Mon 14 Dec</p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-ink">
                Send to ({partnerOptions.length} selected)
              </p>
              <p className="text-xs text-muted-light">
                Each partner gets it on their preferred channel
              </p>
            </div>
            <div className="mt-2.5 space-y-2.5">
              {partnerOptions.map((partner) => {
                const checked = checkedIds.includes(partner.lsp_id);
                return (
                  <label
                    key={partner.lsp_id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition-colors ${
                      checked
                        ? "border-ink/30 bg-white"
                        : "border-border-light bg-ivory/40 opacity-75"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePartner(partner.lsp_id)}
                        className="h-4 w-4 rounded border-border-light accent-ink"
                      />
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-ink"
                        style={{ backgroundColor: partner.color }}
                      >
                        {partner.initials}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {partner.name}
                        </p>
                        <p className="text-xs text-muted-light">{partner.meta}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          partner.channel === "logisys_webhook"
                            ? "border-lens/25 bg-lens/10 text-lens"
                            : partner.channel === "email"
                            ? "border-ink/15 bg-ivory text-ink"
                            : "border-verified/30 bg-verified/10 text-[#0B6D5E]"
                        }`}
                      >
                        {partner.channel === "logisys_webhook" && (
                          <Webhook className="h-3 w-3" />
                        )}
                        {partner.channel === "email" && <Mail className="h-3 w-3" />}
                        {partner.channel === "whatsapp" && (
                          <MessageCircle className="h-3 w-3" />
                        )}
                        {partner.channelLabel}
                      </span>
                      <p className="mt-0.5 text-[11px] text-muted-light">
                        {partner.channelNote}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-ink">Replies due</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(["Tomorrow 12:00", "Tue 10:00", "Pick a time"] as const).map(
                  (opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDueOption(opt)}
                      className={`sutra-press sutra-focus rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        dueOption === opt
                          ? "border-ink bg-ink text-ivory"
                          : "border-border-light bg-white text-ink hover:bg-ivory"
                      }`}
                    >
                      {opt}
                    </button>
                  )
                )}
              </div>
              {dueOption === "Pick a time" && (
                <input
                  type="text"
                  value={customDue}
                  onChange={(e) => setCustomDue(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border-light px-3 py-1.5 text-xs text-ink"
                  aria-label="Custom reply deadline"
                />
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-ink">Compare in</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {compareCurrencies.map((c) => {
                  const active = currency === c;
                  const label =
                    c === "INR"
                      ? "₹ INR"
                      : c === "USD"
                      ? "$ USD"
                      : c === "EUR"
                      ? "€ EUR"
                      : "AED";
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => void setCurrency(c)}
                      className={`sutra-press sutra-focus rounded-lg border px-3 py-1.5 font-mono text-xs font-medium ${
                        active
                          ? "border-ink bg-ink text-ivory"
                          : "border-border-light bg-white text-ink hover:bg-ivory"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {whatsappPartners.length > 0 && (
            <div className="mt-5 rounded-xl border border-border-light bg-ivory-surface p-3.5">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-light">
                <MessageCircle className="h-3.5 w-3.5 text-verified" />
                Preview on WhatsApp ({whatsappPartners.map((p) => p.name).join(", ")})
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink">
                [RFQ {activeShipment?.shipment_id ?? "SHP-1001"}] Hi{" "}
                {whatsappPartners[0].name},{" "}
                {activeShipment?.exporter_name ?? "Exporter"} needs a quote:{" "}
                {totalCartons} cartons ({totalWeight} kg),{" "}
                {activeShipment?.origin_locode ?? "INNSA"} to{" "}
                {activeShipment?.destination_locode ?? "AEJEA"},{" "}
                {activeShipment?.incoterm ?? "FOB"}, HS{" "}
                {primaryItem?.hs_code ?? "61091000"}, ready Mon 14 Dec. Please
                reply with your all-in number and free detention days by{" "}
                {activeDue}. Quote or update via{" "}
                <span className="font-mono text-[11px] underline">
                  https://xportpro.demo/rfq/{activeShipment?.shipment_id ?? "SHP-1001"}-{whatsappPartners[0].lsp_id}
                </span>
              </p>
            </div>
          )}

          {emailPartners.length > 0 && (
            <div className="mt-3 rounded-xl border border-border-light bg-white p-3.5 shadow-xs">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-light">
                <Mail className="h-3.5 w-3.5 text-ink" />
                Preview on Gmail ({emailPartners.map((p) => p.name).join(", ")})
              </p>
              <div className="mt-2 rounded-lg border border-border-light/80 bg-[#FAFAFA] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink">
                    [RFQ {activeShipment?.shipment_id ?? "SHP-1001"}]{" "}
                    {activeShipment?.origin_locode ?? "INNSA"} -&gt;{" "}
                    {activeShipment?.destination_locode ?? "AEJEA"} (
                    {activeShipment?.container_type ?? "20GP"},{" "}
                    {activeShipment?.incoterm ?? "FOB"})
                  </span>
                  <span className="rounded bg-[#E8EAED] px-1.5 py-0.5 text-[10px] font-medium text-[#5F6368]">
                    Inbox
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-midnight text-[10px] font-bold text-zari">
                    {(activeShipment?.exporter_name ?? "EX")
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-ink">
                      {activeShipment?.exporter_name ?? "Exporter"} via Sutra
                    </div>
                    <div className="text-[10px] text-muted-light">
                      to {emailPartners[0].name}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-ink">
                  1-Click RFQ for{" "}
                  <span className="font-mono">
                    {activeShipment?.shipment_id ?? "SHP-1001"}
                  </span>
                  . Reply or open:{" "}
                  <span className="text-[#1A73E8] underline">
                    http://localhost:3000/g/
                    {activeShipment?.shipment_id ?? "SHP-1001"}-
                    {emailPartners[0].lsp_id}
                  </span>
                </p>
                <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#5F6368]">
                  <span className="rounded-full border border-[#DADCE0] bg-white px-3 py-1 font-medium">
                    ↩ Reply
                  </span>
                  <span className="rounded-full border border-[#DADCE0] bg-white px-3 py-1 font-medium">
                    ↪ Forward
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border-light">
            <p className="flex items-center gap-1.5 text-xs text-muted-light">
              <Lock className="h-3.5 w-3.5" />
              Invoice value and buyer details are never sent.
            </p>
            <div className="flex items-center gap-2.5 self-end sm:self-auto">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="sutra-press sutra-focus rounded-xl border border-border-light bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-ivory"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="button"
                onClick={handleSend}
                disabled={checkedIds.length === 0 || sending}
                className="sutra-press sutra-focus inline-flex items-center gap-2 rounded-xl bg-zari px-4 py-2 text-xs font-bold text-ink hover:bg-[#f5c45e] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending
                  ? "Sending..."
                  : `Send ${checkedIds.length} request${checkedIds.length === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
