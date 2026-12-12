import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { DriverPhoneFlow } from "../components/DriverPhoneFlow";
import { sutraApi } from "../lib/api";

/**
 * Magic-link Driver route (/g/demo, /g/:token).
 * No login required. Zero price fields rendered anywhere.
 */
export function DriverGuestPage() {
  const { token = "demo" } = useParams();

  useEffect(() => {
    void sutraApi.getGuestView(token);
  }, [token]);

  return (
    <div className="min-h-screen bg-midnight-grid text-ivory px-4 py-6 flex flex-col items-center justify-between">
      <div className="w-full max-w-[460px] flex items-center justify-between">
        <BrandLogo variant="lockup" height={24} />
        <Link
          to="/app/shipments/SHP-1001"
          className="inline-flex items-center gap-1.5 rounded-xl border border-ivory/15 bg-ink px-3 py-1.5 text-xs font-semibold text-ivory/85 hover:text-ivory"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to room
        </Link>
      </div>

      <main className="my-8 w-full flex flex-col items-center">
        <DriverPhoneFlow />
      </main>

      <p className="text-[11px] text-muted-dark text-center">
        Magic link <span className="font-mono">/g/{token}</span> · Western Road Cargo
        · Price-free transport extract
      </p>
    </div>
  );
}
