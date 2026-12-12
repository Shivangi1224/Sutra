"""Realistic Indian MSME export channel payloads for testing and live demo."""

SAMPLE_WHATSAPP_CHA_LEO = {
    "company_id": "LSP-CHA-INNSA-01",
    "shipment_id": "SHP-2026-001",
    "channel": "whatsapp",
    "raw_text": "Sir SHP-2026-001 JNPT INNSA SB 8841209 cleared, LEO granted today 11:30 AM. Docs attached.",
}

SAMPLE_EMAIL_FORWARDER_QUOTE = {
    "company_id": "LSP-FWD-MUM-01",
    "shipment_id": "SHP-2026-001",
    "channel": "email",
    "raw_text": (
        "Dear Team, Quote for SHP-2026-001 INNSA to DEHAM 40HC: "
        "Ocean Freight USD 1850, Local Charges USD 320, Transit 22 days."
    ),
}

SAMPLE_LOGISYS_WEBHOOK = {
    "company_id": "LSP-FWD-MUM-01",
    "shipment_id": "SHP-2026-001",
    "channel": "logisys_webhook",
    "raw_payload": {
        "JobReference": "SHP-2026-001",
        "EventCode": "SOB",
        "PortCode": "INNSA",
        "Remarks": "Container MSKU9041221 loaded on MV Hamburg Express, sailed from JNPT.",
        "DocumentRef": "bill_of_lading",
    },
}
