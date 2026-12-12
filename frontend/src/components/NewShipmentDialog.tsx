import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Plus, X } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import type { Incoterm } from "../types/sutra";

export function NewShipmentDialog() {
  const { newShipmentOpen, setNewShipmentOpen, addShipment } = useWorkspace();
  const [origin, setOrigin] = useState("INNSA|Nhava Sheva");
  const [dest, setDest] = useState("AEJEA|Jebel Ali");
  const [incoterm, setIncoterm] = useState<Incoterm>("FOB");
  const [description, setDescription] = useState("Fresh Alphonso Mangoes");
  const [hsCode, setHsCode] = useState("08045020");
  const [cartons, setCartons] = useState(40);
  const [weight, setWeight] = useState(480);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [origin_locode, origin_name] = origin.split("|");
    const [destination_locode, destination_name] = dest.split("|");
    addShipment({
      origin_locode,
      origin_name,
      destination_locode,
      destination_name,
      incoterm,
      description,
      hs_code: hsCode,
      cartons: Number(cartons) || 20,
      gross_weight_kg: Number(weight) || 250,
    });
  };

  return (
    <Dialog.Root open={newShipmentOpen} onOpenChange={setNewShipmentOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-midnight/65 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(94vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white border border-border-light p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="font-display text-3xl text-ink">
                Start a shipment
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-muted-light">
                Creates one shared Cargo Passport record for all five companies.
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

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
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
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                  className="w-full rounded-xl border border-border-light bg-ivory-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Cargo description
              </label>
              <input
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
                className="sutra-press inline-flex items-center gap-1.5 rounded-xl bg-zari px-4 py-2 text-xs font-bold text-ink"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Cargo Passport
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
