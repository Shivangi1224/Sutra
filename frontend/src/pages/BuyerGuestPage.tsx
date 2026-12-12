import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock, Lock, Package } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";

/**
 * Magic-link Buyer route (/c/demo, /c/:token).
 * Approved milestones only. No prices, no phone numbers, no documents.
 */
export function BuyerGuestPage() {
  const { token = "demo" } = useParams();

  const approvedMilestones = [
    {
      title: "Booking confirmed",
      date: "Thu 11 Dec",
      done: true,
    },
    {
      title: "Cargo picked up from Pune",
      date: "Mon 14 Dec · 11:12",
      done: true,
    },
    {
      title: "Received at Nhava Sheva CFS",
      date: "Mon 14 Dec · 15:40",
      done: true,
    },
    {
      title: "Customs cleared",
      date: "Pending",
      done: false,
    },
    {
      title: "Loaded on vessel",
      date: "Expected Thu 18 Dec",
      done: false,
    },
    {
      title: "Arrived at Jebel Ali",
      date: "Expected Wed 24 Dec",
      done: false,
    },
  ];

  return (
    <div className="min-h-screen bg-midnight-grid text-ivory px-4 py-6 flex flex-col items-center justify-between">
      <div className="w-full max-w-[540px] flex items-center justify-between">
        <BrandLogo variant="lockup" height={24} />
        <Link
          to="/app/shipments/SHP-1001"
          className="inline-flex items-center gap-1.5 rounded-xl border border-ivory/15 bg-ink px-3 py-1.5 text-xs font-semibold text-ivory/85 hover:text-ivory"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to room
        </Link>
      </div>

      <main className="my-8 w-full max-w-[540px] rounded-2xl bg-white p-6 text-ink shadow-2xl border border-border-light space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border-light">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-lens/12 px-2.5 py-0.5 text-[11px] font-semibold text-lens">
              Buyer guest lens · Al Noor Garments
            </span>
            <h1 className="mt-2 font-mono text-2xl font-bold text-ink">SHP-1001</h1>
            <p className="mt-0.5 text-xs text-muted-light">
              Nhava Sheva (<span className="font-mono">INNSA</span>) → Jebel Ali (
              <span className="font-mono">AEJEA</span>) · FOB
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl bg-ivory px-3 py-1.5 text-xs font-semibold text-ink border border-border-light">
            <Package className="h-3.5 w-3.5 text-zari" />
            20 cartons · 250 kg
          </span>
        </div>

        <div>
          <h2 className="text-xs font-bold text-ink mb-3">Approved milestones</h2>
          <div className="space-y-3">
            {approvedMilestones.map((m) => (
              <div
                key={m.title}
                className="flex items-center justify-between rounded-xl border border-border-light bg-ivory-surface px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${
                      m.done
                        ? "bg-verified/15 text-[#0B6D5E]"
                        : "bg-white border border-border-light text-muted-light"
                    }`}
                  >
                    {m.done ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                  </span>
                  <span className="font-semibold text-ink">{m.title}</span>
                </div>
                <span className="font-mono text-[11px] text-muted-light">{m.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#F4F6FA] px-4 py-3 flex items-center gap-2.5 text-xs text-muted-light">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Approved milestones only. Commercial invoices, quotes and phone numbers
            are excluded for buyer seats.
          </span>
        </div>
      </main>

      <p className="text-[11px] text-muted-dark text-center">
        Magic link <span className="font-mono">/c/{token}</span> · Buyer milestone
        tracker
      </p>
    </div>
  );
}
