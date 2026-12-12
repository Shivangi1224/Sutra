# 3-Minute Live Demo Script & Judge Q&A (`SHP-1001`)

> **Hook:** *"MSME exporters do not fail at shipping because they cannot find a truck. They fail because five companies never share one version of the truth, and the exporter becomes the API."*

---

## Seeded World (`SHP-1001`)
- **Exporter:** ABC Textiles (Pune, Maharashtra)
- **Cargo:** 1,000 Cotton T-shirts, 20 cartons, 250 kg | **Term:** `FOB Nhava Sheva` | **Lane:** `INNSA → AEJEA`
- **Partners:** Western Road Cargo (Transporter, Ramesh), SafeStore CFS (Warehouse), Global Customs Assist (CHA, Meera), Mumbai Freight Solutions (Forwarder, Quote Locked), Al Noor Garments (Overseas Buyer Guest)

---

## Step-by-Step Stage Script (3 Minutes)

### 0:00–0:35 — Night Card, Chairs & Baton
1. Open **Exporter Home** → point out the **Night Card** (one sentence: *"SHP-1001 is with Global Customs Assist..."*) and the real **Chase Killer** count (*"Chases avoided this week"*).
2. Open **`SHP-1001` Cargo Passport** → show **Empty Chairs** (lit up by `FOB Nhava Sheva` Incoterm rules) and the **Reverse Cut-Off Clock** in IST showing buffer slip.

### 0:35–1:15 — Role Lenses, Driver Ritual & Conflict Radar
3. Flip the **Presentation Lens Switcher** to **Transporter Phone**:
   - Show the **3-Tap Driver Ritual** (20 cartons, vehicle `MH04-AB-1234`) and the **Minted Price-Free Transport Extract**—zero invoice prices leaked.
4. Flip to **Warehouse (SafeStore CFS)** logging **18 cartons** inward → **Quantity Conflict Radar** triggers automatically (*20 vs 18 cartons*), locking *Ready-to-Move* until resolved.

### 1:15–1:50 — Sight Receipts & Quote Lock
5. Flip to **Customs Broker (Meera)** → Commercial Invoice is amber until she clicks **Sight Receipt** (*"I have seen v2"*).
6. Attempt a silent price revision on the accepted Forwarder quote → **Quote Lock & Rate-Drift Alarm** blocks it (`409 Conflict`).

### 1:50–2:35 — Local Ollama AI (RTX 5060) & Interoperability
7. Open **Connectivity Hub / WhatsApp Bridge** → paste Hinglish update from `docs/samples/whatsapp_hinglish_updates.json`:
   *"Bhai truck MH04-AB-1234 stuck at Panvel toll, 6 hr jam, JNPT gate-in delayed"*
   - `qwen2.5:7b` (local on Yash's RTX 5060) proposes structured chips (**human confirms before write**).
   - Confirm → milestone updates and **Delay Ripple-Effect** alerts downstream cutoff risk.
8. Trigger **Logi-Sys Webhook** (`docs/samples/logisys_webhook_payload.json`) and upload **`docs/samples/transporter_milestones.csv`** (showing 3 rows imported + 1 bad row caught cleanly).

### 2:35–3:00 — Buyer Confidence & Immediate Revoke
9. Open **Buyer Confidence Link (`/c/:token`)** → calm milestone timeline, zero prices/partner numbers.
10. Click **Revoke Guest** → refresh → `403` immediate blindness.
11. Close with **Cost Telemetry**: `>=70%` deterministic `$0.000` execution + 100% private local AI.

---

## Sharp Judge Q&A
- **"Why not just use WhatsApp?"** WhatsApp cannot revoke access, lock a quote, mint a price-free transport extract, or stop two conflicting carton counts.
- **"What if a transporter has no ERP or API?"** Three doors, one milestone shape: 3-tap Magic Link (`/g/:token`), validated CSV import, or idempotent REST webhook.
- **"Are you replacing Softlink Logi-Sys?"** No—we are the ambient MSME connectivity layer above it, syncing cleanly via `Logi-Sys` webhooks/CSV.
