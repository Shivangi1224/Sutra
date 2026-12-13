import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Plus, X } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import type { Incoterm } from "../types/sutra";

export function NewShipmentDialog() {
  const navigate = useNavigate();
  const { newShipmentOpen, setNewShipmentOpen, addShipment } = useWorkspace();
  const [exporterName, setExporterName] = useState("ABC Textiles, Pune");
  const [origin, setOrigin] = useState("INNSA|Nhava Sheva");
  const [dest, setDest] = useState("AEJEA|Jebel Ali");
  const [incoterm, setIncoterm] = useState<Incoterm>("FOB");
  const [description, setDescription] = useState("Fresh Alphonso Mangoes");
  const [hsCode, setHsCode] = useState("08045020");
  const [cartons, setCartons] = useState(40);
  const [weight, setWeight] = useState(480);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanedHs = hsCode.replace(/\./g, "").trim();
    if (!/^\d{6}(\d{2})?$/.test(cleanedHs)) {
      setErrorMsg("HS code must be 6 or 8 numeric digits (e.g. 08045020 or 61091000).");
      return;
    }

    const [origin_locode, origin_name] = origin.split("|");
    const [destination_locode, destination_name] = dest.split("|");
    if (origin_locode === destination_locode) {
      setErrorMsg("Origin and destination port cannot be the same.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await addShipment({
        exporter_name: exporterName,
        origin_locode,
        origin_name,
        destination_locode,
        destination_name,
        incoterm,
        description,
        hs_code: cleanedHs,
        cartons: Number(cartons) || 20,
        gross_weight_kg: Number(weight) || 250,
      });
      navigate(`/app/shipments/${created.shipment_id}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not create Cargo Passport. Please check inputs."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root
      open={newShipmentOpen}
      onOpenChange={(open) => {
        setNewShipmentOpen(open);
        if (!open) setErrorMsg(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-midnight/65 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(94vw,520px)] max-h-[92vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white border border-border-light p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="font-display text-3xl text-ink">
                Start a shipment
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-muted-light">
                Creates one shared Cargo Passport record in the database for all partners.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="sutra-press sutra-focus flex h-8 w-8 items-center justify-center rounded-lg border border-border-light bg-ivory/60 text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Exporter name
              </label>
              <input
                required
                minLength={2}
                value={exporterName}
                onChange={(e) => setExporterName(e.target.value)}
                className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Origin port
                </label>
                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="INNSA|Nhava Sheva">Nhava Sheva (INNSA)</option>
                  <option value="INMUN|Mundra">Mundra (INMUN)</option>
                  <option value="INMAA|Chennai">Chennai (INMAA)</option>
                  <option value="INTKD|Tughlakabad">Tughlakabad (INTKD)</option>
                  <option value="INBOM|Mumbai Air">Mumbai Air (INBOM)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Destination port
                </label>
                <select
                  value={dest}
                  onChange={(e) => setDest(e.target.value)}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="AEJEA|Jebel Ali">Jebel Ali (AEJEA)</option>
                  <option value="SAJED|Jeddah">Jeddah (SAJED)</option>
                  <option value="DEHAM|Hamburg">Hamburg (DEHAM)</option>
                  <option value="NLRTM|Rotterdam">Rotterdam (NLRTM)</option>
                  <option value="USNYC|New York">New York (USNYC)</option>
                  <option value="SGSIN|Singapore">Singapore (SGSIN)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Incoterm
                </label>
                <select
                  value={incoterm}
                  onChange={(e) => setIncoterm(e.target.value as Incoterm)}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 text-sm text-ink"
                >
                  <option value="FOB">FOB</option>
                  <option value="CIF">CIF</option>
                  <option value="EXW">EXW</option>
                  <option value="CFR">CFR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  HS code
                </label>
                <input
                  required
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                  placeholder="6 or 8 digits e.g. 08045020"
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Cargo description
              </label>
              <input
                required
                minLength={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Cartons
                </label>
                <input
                  type="number"
                  min={1}
                  value={cartons}
                  onChange={(e) => setCartons(Number(e.target.value))}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Gross weight (kg)
                </label>
                <input
                  type="number"
                  min={1}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-conflict/35 bg-[#FFF4F2] px-3 py-2 text-xs font-medium text-[#B93829]"
              >
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border-light">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="sutra-press rounded-xl border border-border-light px-4 py-2 text-xs font-semibold text-ink"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="submit"
                disabled={submitting}
                className="sutra-press inline-flex items-center gap-1.5 rounded-xl bg-zari px-4 py-2 text-xs font-bold text-ink disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {submitting ? "Creating..." : "Create Cargo Passport"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
