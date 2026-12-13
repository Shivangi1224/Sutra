"""Gmail SMTP & WhatsApp Cloud API Outbound/Inbound Channel Adapter."""

import os
import smtplib
from email.message import EmailMessage
from typing import Any, Dict, List
from uuid import uuid4

import httpx

from backend.adapters.logisys_adapter import export_shipment_to_logisys
from backend.bus.event_bus import AgentEventBus, default_bus
from backend.schemas.agent_bus import ChannelIngestRequest, CostTelemetry
from backend.schemas.common import ChannelType, ExecutionMode
from backend.schemas.lsp import LSPProfile
from backend.schemas.shipment import ShipmentRecord
from backend.schemas.sutra import OutboundDispatchReceipt


class ChannelDispatchAgent:
    """Dispatches 1-click RFQs and bridges inbound WhatsApp Cloud webhooks."""

    AGENT_NAME = "ChannelDispatchAgent"

    def __init__(self, bus: AgentEventBus = default_bus) -> None:
        self.bus = bus

    def dispatch_one_click_rfq(
        self,
        shipment: ShipmentRecord,
        lsps: List[LSPProfile],
        channels: List[ChannelType],
        magic_link_base: str = "http://localhost:3000/g",
    ) -> List[OutboundDispatchReceipt]:
        """Send RFQ over Gmail SMTP, WhatsApp Cloud API, or Logi-Sys with offline fallback."""
        receipts: List[OutboundDispatchReceipt] = []
        subject = (
            f"[RFQ {shipment.shipment_id}] {shipment.origin_locode} -> "
            f"{shipment.destination_locode} ({shipment.container_type}, {shipment.incoterm.value})"
        )

        active_channels = channels or [ChannelType.EMAIL]
        for lsp in lsps:
            channel = (
                lsp.preferred_channel
                if lsp.preferred_channel in active_channels
                else active_channels[0]
            )
            magic_url = f"{magic_link_base}/{shipment.shipment_id}-{lsp.lsp_id}"

            if channel == ChannelType.EMAIL:
                recipient = os.getenv("DEMO_TO_EMAIL") or f"ops@{lsp.lsp_id.lower()}.example.com"
                status, ext_id = self._send_gmail(
                    to_addr=recipient,
                    subject=subject,
                    body=f"1-Click RFQ for {shipment.shipment_id}. Reply or open: {magic_url}",
                )
            elif channel == ChannelType.WHATSAPP:
                recipient = os.getenv("DEMO_TO_PHONE") or "+91-98000-00000"
                items = getattr(shipment, "items", []) or []
                total_cartons = sum(getattr(i, "cartons", 0) for i in items)
                total_weight = round(sum(getattr(i, "gross_weight_kg", 0) for i in items))
                hs_code = items[0].hs_code if items else "61091000"
                wa_text = (
                    f"[RFQ {shipment.shipment_id}] Hi {lsp.company_name}, "
                    f"{shipment.exporter_name} needs a quote: {total_cartons} cartons ({total_weight} kg), "
                    f"{shipment.origin_locode} to {shipment.destination_locode}, {shipment.incoterm.value if hasattr(shipment.incoterm, 'value') else shipment.incoterm}, "
                    f"HS {hs_code}, ready Mon 14 Dec. Please reply with your all-in number and free "
                    f"detention days. Quote or update via {magic_url}"
                )
                status, ext_id = self._send_whatsapp(
                    phone=recipient.lstrip("+").replace("-", ""),
                    text=wa_text,
                )
            else:
                _payload = export_shipment_to_logisys(shipment)
                status, ext_id = "dispatched_logisys", f"LOGI-{uuid4().hex[:6].upper()}"
                recipient = lsp.company_name

            receipt = OutboundDispatchReceipt(
                dispatch_id=f"DSP-{uuid4().hex[:8].upper()}",
                shipment_id=shipment.shipment_id,
                lsp_id=lsp.lsp_id,
                channel=channel,
                recipient=recipient,
                status=status,
                external_message_id=ext_id,
            )
            receipts.append(receipt)

        self.bus.emit_event(
            event_type="RFQ_DISPATCHED",
            source_agent=self.AGENT_NAME,
            target_agent="ExporterWorkspace",
            shipment_id=shipment.shipment_id,
            payload={"dispatched_count": len(receipts)},
            telemetry=CostTelemetry(
                execution_mode=ExecutionMode.DETERMINISTIC,
                rule_hit="one_click_channel_dispatch",
            ),
        )
        return receipts

    def parse_whatsapp_cloud_webhook(self, webhook_payload: Dict[str, Any]) -> ChannelIngestRequest:
        """Normalize Meta WhatsApp Cloud API v21.0 webhook JSON into ChannelIngestRequest."""
        text_body = ""
        sender_id = "whatsapp-partner"
        try:
            change = webhook_payload["entry"][0]["changes"][0]["value"]
            msg = change["messages"][0]
            sender_id = msg.get("from", sender_id)
            text_body = msg.get("text", {}).get("body", "")
        except (KeyError, IndexError, TypeError):
            text_body = str(webhook_payload.get("text") or webhook_payload)

        return ChannelIngestRequest(
            company_id=sender_id,
            channel=ChannelType.WHATSAPP,
            raw_text=text_body,
            raw_payload=webhook_payload,
        )

    def _send_gmail(self, to_addr: str, subject: str, body: str) -> tuple[str, str]:
        user = os.getenv("SMTP_USER")
        password = os.getenv("SMTP_APP_PASSWORD")
        host = os.getenv("SMTP_HOST", "smtp.gmail.com")
        port = int(os.getenv("SMTP_PORT", "587"))
        if not user or not password:
            return "simulated_sent", f"SIM-MAIL-{uuid4().hex[:6].upper()}"

        msg = EmailMessage()
        msg["From"] = user
        msg["To"] = to_addr
        msg["Subject"] = subject
        msg.set_content(body)
        with smtplib.SMTP(host, port, timeout=10) as smtp:
            smtp.starttls()
            smtp.login(user, password)
            smtp.send_message(msg)
        return "sent_gmail", f"GMAIL-{uuid4().hex[:6].upper()}"

    def _send_whatsapp(self, phone: str, text: str) -> tuple[str, str]:
        # 1. Try Twilio WhatsApp Sandbox if configured
        tw_sid = os.getenv("TWILIO_ACCOUNT_SID")
        tw_token = os.getenv("TWILIO_AUTH_TOKEN")
        tw_from = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")
        if tw_sid and tw_token:
            tw_url = f"https://api.twilio.com/2010-04-01/Accounts/{tw_sid}/Messages.json"
            clean_to = phone if phone.startswith("whatsapp:") else f"whatsapp:+{phone.lstrip('+')}"
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    tw_url,
                    auth=(tw_sid, tw_token),
                    data={"From": tw_from, "To": clean_to, "Body": text},
                )
                resp.raise_for_status()
                data = resp.json()
            return "sent_whatsapp_twilio", str(data.get("sid", f"TW-{uuid4().hex[:6].upper()}"))

        # 2. Try Meta WhatsApp Cloud API if configured
        api_url = os.getenv("WHATSAPP_API_URL", "https://graph.facebook.com/v21.0").rstrip("/")
        phone_id = os.getenv("WHATSAPP_PHONE_ID")
        token = os.getenv("WHATSAPP_TOKEN")
        if phone_id and token:
            url = f"{api_url}/{phone_id}/messages"
            headers = {"Authorization": f"Bearer {token}"}
            payload = {
                "messaging_product": "whatsapp",
                "to": phone,
                "type": "text",
                "text": {"body": text},
            }
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
            msg_id = data.get("messages", [{}])[0].get("id", f"WA-{uuid4().hex[:6].upper()}")
            return "sent_whatsapp", msg_id

        # 3. Zero-API fallback: standard simulated_sent (frontend can also open wa.me deep link)
        return "simulated_sent", f"SIM-WA-{uuid4().hex[:6].upper()}"
