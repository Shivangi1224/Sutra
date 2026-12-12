# Gmail SMTP & WhatsApp Cloud API Channel Setup (`docs/CHANNEL_SETUP.md`)

> Owned by **Orchestrator (`@mihirkamat03`)** — Reference for live 1-click RFQ dispatch, Magic-Link delivery, and inbound WhatsApp webhook ingestion.  
> **Offline Demo Safety:** When `SMTP_*` or `WHATSAPP_*` environment variables are unset, `ChannelDispatchAgent` and `/api/rfqs/one-click` automatically fall back to `simulated_sent` / `simulated_logged` so stage demos never fail.

---

## 1. Environment Variables (`backend/.env`)

```env
# Yash's RTX 5060 Local Ollama Host
OLLAMA_URL=http://<yash-local-ip>:11434
OLLAMA_MODEL=qwen2.5:7b

# Live Foreign Exchange (User Settings -> Default Currency)
FX_API_URL=https://open.er-api.com/v6/latest/USD

# Gmail SMTP (App Password required with 2FA)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.team.account@gmail.com
SMTP_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx

# Meta WhatsApp Cloud API (v21.0)
WHATSAPP_API_URL=https://graph.facebook.com/v21.0
WHATSAPP_PHONE_ID=123456789012345
WHATSAPP_TOKEN=EAAG...
```

---

## 2. Gmail SMTP Setup (2 Minutes)
1. Enable **2-Step Verification** on the demo Gmail account.
2. Create an **App Password** (`Google Account → Security → App passwords`).
3. Set `SMTP_USER` and `SMTP_APP_PASSWORD` in `backend/.env`.
4. `ChannelDispatchAgent._send_gmail` sends `[RFQ SHP-1001] INNSA -> AEJEA (20GP, FOB)` with the partner's scoped Magic Link.

---

## 3. WhatsApp Cloud API Setup & Webhook Test
1. Create a Meta Developer App → add **WhatsApp** product → copy the temporary/permanent **Access Token** and **Phone Number ID**.
2. **Outbound Dispatch (`POST /api/rfqs/one-click`):**
   ```json
   {
     "shipment_id": "SHP-1001",
     "service_categories": ["freight_forwarder", "customs_broker", "transporter"],
     "max_providers_per_category": 2,
     "dispatch_via_channels": ["email", "whatsapp", "logisys_webhook"]
   }
   ```
3. **Inbound Webhook Simulation (`POST /api/webhooks/whatsapp`):**
   ```bash
   curl -X POST http://localhost:8000/api/webhooks/whatsapp \
     -H "Content-Type: application/json" \
     -d '{
       "entry": [{
         "changes": [{
           "value": {
             "messages": [{
               "from": "LSP-TR-001",
               "text": { "body": "SHP-1001 truck MH04-AB-1234 delayed 6 hr at Panvel toll" }
             }]
           }
         }]
       }]
     }'
   ```

---

## 4. Paste-to-Confirm Test (`POST /api/ai/paste-confirm`)
```bash
curl -X POST http://localhost:8000/api/ai/paste-confirm \
  -H "Content-Type: application/json" \
  -d '{
    "company_id": "LSP-TR-001",
    "shipment_id": "SHP-1001",
    "raw_text": "bhai 1000 pcs ready pune warehouse tomorrow 4pm dubai jebel ali 250kg 20 ctns"
  }'
```
Expected response returns `requires_human_confirmation: true` with `proposed_fields` and `low_confidence_fields` chips—never auto-writing to the database.
