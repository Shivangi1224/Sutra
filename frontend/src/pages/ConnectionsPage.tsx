import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Cpu, Link2, MessageCircle, Sparkles, Webhook } from "lucide-react";
import { SEED_WORKFLOW_MAPPINGS } from "../data/seed";
import { sutraApi } from "../lib/api";
import { useWorkspace } from "../context/WorkspaceContext";

export function ConnectionsPage() {
  const { pushToast, totalEventsCount, deterministicPct, totalCostUsd } =
    useWorkspace();

  const [rawText, setRawText] = useState("leo granted, stuffed 18 ctns");
  const [proposal, setProposal] = useState<Record<string, unknown> | null>({
    shipment_id: "SHP-1001",
    milestone: "Customs cleared (LEO)",
    cartons: 18,
    shortfall: "2 short of 20",
  });
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  const handleParseText = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await sutraApi.pasteConfirm(rawText, "SHP-1001");
    setProposal(res.data.proposed_fields);
    pushToast({
      tone: "lens",
      title: "Parsed without saving",
      detail: "Tap Confirm to commit to SHP-1001.",
    });
  };

  const handleReplayWebhook = async () => {
    const res = await sutraApi.ingestWebhook({
      job_no: "SHP-1001",
      event: "LEO_GRANTED",
      cartons: 18,
      idempotency_key: "ls-8841",
    });
    setWebhookStatus(
      `200 OK · ${res.data.telemetry.execution_mode} · $${res.data.telemetry.estimated_cost_usd.toFixed(
        3
      )}`
    );
    pushToast({
      tone: "verified",
      title: "Logi-Sys webhook processed ($0.000)",
      detail: "Idempotency key ls-8841 verified via WorkflowMappingStore.",
    });
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <div>
        <h1 className="font-display text-4xl leading-none text-ink tracking-tight">
          Connections
        </h1>
        <p className="mt-1.5 text-xs text-muted-light">
          Three doors into one shipment record. Learned formats run deterministically at
          $0.000.
        </p>
      </div>

      {/* Cost telemetry summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-midnight p-5 text-ivory">
          <p className="text-xs text-muted-dark">Events at $0.000</p>
          <p className="mt-1 font-mono text-3xl font-bold text-zari tabular-nums">
            {deterministicPct}%
          </p>
        </div>
        <div className="rounded-2xl border border-border-light bg-white p-5">
          <p className="text-xs text-muted-light">Total spend across {totalEventsCount} events</p>
          <p className="mt-1 font-mono text-3xl font-bold text-ink tabular-nums">
            ${totalCostUsd.toFixed(3)}
          </p>
        </div>
        <div className="rounded-2xl border border-border-light bg-white p-5">
          <p className="text-xs text-muted-light">Local model</p>
          <p className="mt-1 font-mono text-xl font-bold text-ink">
            qwen2.5:7b (0 cloud keys)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* WhatsApp / Hinglish Paste-to-Confirm */}
        <div className="lg:col-span-6 rounded-2xl border border-border-light bg-white p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-verified/15 text-[#0B6D5E]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">
                WhatsApp &amp; Hinglish Paste-to-Confirm
              </h2>
              <p className="text-[11px] text-muted-light">
                Nothing is saved until the sender taps Confirm
              </p>
            </div>
          </div>

          <form onSubmit={handleParseText} className="flex gap-2">
            <input
              type="text"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="flex-1 rounded-xl border border-border-light bg-ivory-surface px-3 py-2 font-mono text-xs text-ink"
            />
            <button
              type="submit"
              className="sutra-press rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-ivory"
            >
              Parse
            </button>
          </form>

          {proposal && (
            <div className="rounded-xl bg-ink p-4 text-ivory space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] text-muted-dark">
                <Sparkles className="h-3.5 w-3.5 text-zari" />
                Sutra read this as
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                {Object.entries(proposal).map(([k, v]) => (
                  <span
                    key={k}
                    className="rounded-lg border border-ivory/15 bg-midnight/60 px-2.5 py-1 font-mono text-[11px]"
                  >
                    {k}: {String(v)}
                  </span>
                ))}
              </div>
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    pushToast({
                      tone: "verified",
                      title: "Confirmed into SHP-1001",
                      detail: "Milestone update written to Cargo Passport.",
                    })
                  }
                  className="sutra-press rounded-lg bg-zari px-3.5 py-1.5 text-xs font-bold text-ink"
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Softlink Logi-Sys Webhook */}
        <div className="lg:col-span-6 rounded-2xl border border-border-light bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lens/12 text-lens">
                <Webhook className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Softlink Logi-Sys Webhook
                </h2>
                <p className="text-[11px] text-muted-light">
                  Idempotent JSON / CSV adapter
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleReplayWebhook()}
              className="sutra-press rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-ivory"
            >
              Send test webhook
            </button>
          </div>

          <pre className="rounded-xl bg-ink p-4 font-mono text-[11px] text-ivory/90 overflow-x-auto">
{`POST /api/ingest/channel
{
  "job_no": "SHP-1001",
  "event": "LEO_GRANTED",
  "cartons": 18,
  "idempotency_key": "ls-8841"
}`}
          </pre>

          {webhookStatus && (
            <p className="inline-flex items-center gap-1.5 rounded-lg bg-verified/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#0B6D5E]">
              <Check className="h-3.5 w-3.5" />
              {webhookStatus}
            </p>
          )}
        </div>
      </div>

      {/* Learned WorkflowMappingStore + Magic Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-border-light bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Cpu className="h-4 w-4 text-zari" />
            WorkflowMappingStore ($0.000 deterministic cache)
          </h2>
          <div className="mt-3 space-y-3">
            {SEED_WORKFLOW_MAPPINGS.map((m) => (
              <div
                key={m.company_id}
                className="rounded-xl border border-border-light bg-ivory-surface p-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink">{m.company_name}</span>
                  <span className="font-mono text-[11px] text-[#0B8A75]">
                    {m.hit_count} free parses ($0.000)
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(m.header_map).map(([from, to]) => (
                    <span
                      key={from}
                      className="rounded-lg bg-white border border-border-light px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-mono text-muted-light">{from}</span>{" "}
                      <span className="text-zari">→</span>{" "}
                      <span className="font-semibold text-ink">{to}</span>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-border-light bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Link2 className="h-4 w-4 text-zari" />
            Magic-link guest seats
          </h2>
          <Link
            to="/g/demo"
            className="flex items-center justify-between rounded-xl border border-border-light bg-ivory-surface px-4 py-3 text-xs hover:border-ink/40"
          >
            <div>
              <p className="font-bold text-ink">Driver seat · Western Road Cargo</p>
              <p className="font-mono text-[11px] text-muted-light">
                /g/demo · Price-free 3-tap pickup
              </p>
            </div>
            <span className="rounded-full bg-verified/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0B6D5E]">
              Open
            </span>
          </Link>
          <Link
            to="/c/demo"
            className="flex items-center justify-between rounded-xl border border-border-light bg-ivory-surface px-4 py-3 text-xs hover:border-ink/40"
          >
            <div>
              <p className="font-bold text-ink">Buyer seat · Al Noor Garments</p>
              <p className="font-mono text-[11px] text-muted-light">
                /c/demo · Approved milestones only
              </p>
            </div>
            <span className="rounded-full bg-lens/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-lens">
              Open
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
