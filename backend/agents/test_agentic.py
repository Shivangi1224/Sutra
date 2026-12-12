"""Real-data unit tests for code-first agents, Softlink adapters, and Event Bus."""

from backend.adapters.channel_samples import (
    SAMPLE_EMAIL_FORWARDER_QUOTE,
    SAMPLE_LOGISYS_WEBHOOK,
    SAMPLE_WHATSAPP_CHA_LEO,
)
from backend.adapters.logisys_adapter import export_shipment_to_logisys, export_shipment_to_logisys_csv
from backend.agents.matching_agent import get_live_fx_to_inr
from backend.agents.orchestrator import AgenticOrchestrator
from backend.bus.event_bus import AgentEventBus
from backend.schemas.agent_bus import ChannelIngestRequest
from backend.schemas.common import ChannelType, Currency, Incoterm, ServiceCategory, ShipmentStatus
from backend.schemas.lsp import LSPProfile, RFQDispatchRequest
from backend.schemas.shipment import CargoItem, DocumentCheckRequest, MilestoneUpdateRequest, ShipmentRecord


def _sample_shipment() -> ShipmentRecord:
    return ShipmentRecord(
        shipment_id="SHP-2026-001",
        exporter_name="Tiruppur Cotton Exports Pvt Ltd",
        origin_locode="INNSA",
        destination_locode="DEHAM",
        incoterm=Incoterm.FOB,
        currency=Currency.USD,
        container_type="40HC",
        items=[
            CargoItem(
                description="100% Cotton Knitted T-Shirts",
                hs_code="610910",
                quantity=5000,
                cartons=100,
                net_weight_kg=1200.0,
                gross_weight_kg=1320.0,
                unit_price=4.50,
                line_total=22500.0,
            )
        ],
        invoice_total=22500.0,
        status=ShipmentStatus.CUSTOMS_FILED,
        available_docs=["commercial_invoice", "packing_list", "shipping_bill"],
    )


def test_deterministic_whatsapp_and_email_ingestion_costs_zero() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    wa_res = orch.ingestion.ingest(ChannelIngestRequest(**SAMPLE_WHATSAPP_CHA_LEO))
    assert wa_res["kind"] == "milestone"
    assert wa_res["parsed"]["target_status"] == ShipmentStatus.LEO_GRANTED.value
    assert wa_res["telemetry"].estimated_cost_usd == 0.0

    email_res = orch.ingestion.ingest(ChannelIngestRequest(**SAMPLE_EMAIL_FORWARDER_QUOTE))
    assert email_res["kind"] == "quote"
    assert email_res["parsed"]["freight_amount"] == 1850.0
    assert email_res["parsed"]["local_charges"] == 320.0
    assert email_res["telemetry"].estimated_cost_usd == 0.0

    summary = bus.telemetry_summary()
    assert summary["deterministic_pct"] == 100.0
    assert summary["total_cost_usd"] == 0.0


def test_logisys_roundtrip_export_and_webhook() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)
    shipment = _sample_shipment()

    logisys_json = export_shipment_to_logisys(shipment)
    assert logisys_json["Routing"]["POL"] == "INNSA"
    assert logisys_json["Routing"]["POD"] == "DEHAM"
    assert "610910" in logisys_json["CargoSummary"]["HSCodes"]

    csv_out = export_shipment_to_logisys_csv(shipment)
    assert "SHP-2026-001" in csv_out

    res = orch.ingestion.ingest(ChannelIngestRequest(**SAMPLE_LOGISYS_WEBHOOK))
    assert res["parsed"]["target_status"] == ShipmentStatus.VESSEL_SAILED


def test_fsm_blocks_illegal_transition_and_creates_ticket() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)
    shipment = _sample_shipment()  # Currently CUSTOMS_FILED

    # Illegal jump directly to VESSEL_SAILED without LEO_GRANTED & GATE_IN
    ok, reason, ticket = orch.coordinator.apply_milestone(
        shipment,
        MilestoneUpdateRequest(
            shipment_id=shipment.shipment_id,
            target_status=ShipmentStatus.VESSEL_SAILED,
            actor_role=ServiceCategory.FREIGHT_FORWARDER,
            source_channel=ChannelType.LOGISYS_WEBHOOK,
        ),
    )
    assert ok is False
    assert "Illegal transition" in reason
    assert ticket is not None
    assert len(bus.get_tickets(shipment.shipment_id)) == 1


def test_document_gatekeeper_catches_weight_and_carton_mismatch() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)
    shipment = _sample_shipment()

    ok, discrepancies, ticket = orch.gatekeeper.verify_document(
        shipment,
        DocumentCheckRequest(
            shipment_id=shipment.shipment_id,
            doc_type="packing_list",
            hs_codes=["610910"],
            total_cartons=95,  # Mismatch: expected 100
            net_weight_kg=1200.0,
            gross_weight_kg=1300.0,
            invoice_total=22500.0,
        ),
    )
    assert ok is False
    assert any("Carton mismatch" in d for d in discrepancies)
    assert ticket is not None


def test_smart_matching_and_quote_normalization() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    lsps = [
        LSPProfile(
            lsp_id="LSP-FWD-MUM-01",
            company_name="Seaways Global Logistics Pvt Ltd",
            service_category=ServiceCategory.FREIGHT_FORWARDER,
            supported_locodes=["INNSA", "INMUN", "DEHAM"],
            trade_lanes=["INNSA-DEHAM"],
            cargo_specialties=["Textiles", "General Cargo"],
            certifications=["FIATA", "AEO"],
            avg_sla_score=94.0,
            on_time_rate=0.96,
            preferred_channel=ChannelType.LOGISYS_WEBHOOK,
        ),
        LSPProfile(
            lsp_id="LSP-CHA-INNSA-01",
            company_name="Apex Customs & Clearance",
            service_category=ServiceCategory.CUSTOMS_BROKER,
            supported_locodes=["INNSA"],
            trade_lanes=["INNSA-DEHAM"],
            cargo_specialties=["Textiles"],
            certifications=["AEO"],
            avg_sla_score=91.0,
            on_time_rate=0.93,
            preferred_channel=ChannelType.WHATSAPP,
        ),
    ]

    matches = orch.matching.match_partners(
        RFQDispatchRequest(
            shipment_id="SHP-2026-001",
            origin_locode="INNSA",
            destination_locode="DEHAM",
            service_category=ServiceCategory.FREIGHT_FORWARDER,
            container_type="40HC",
            cargo_category="Textiles",
        ),
        lsps,
    )
    assert len(matches) == 1
    assert matches[0].lsp.lsp_id == "LSP-FWD-MUM-01"

    quote = orch.matching.normalize_quote(
        shipment_id="SHP-2026-001",
        lsp_id="LSP-FWD-MUM-01",
        lsp_name="Seaways Global Logistics Pvt Ltd",
        source_channel=ChannelType.EMAIL,
        original_currency=Currency.USD,
        freight_amount=1850.0,
        local_charges=320.0,
        transit_days=22,
    )
    assert quote.total_original == 2170.0
    assert quote.total_usd == 2170.0
    assert quote.total_inr == 183365.0


def test_nlp_intent_to_rfq_and_why_matched() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    rfq, telemetry = orch.nlp.parse_intent_to_rfq(
        "Need 40HC cotton textile freight forwarder from JNPT to Hamburg",
        default_shipment_id="SHP-1001",
    )
    assert rfq.origin_locode == "INNSA"
    assert rfq.destination_locode == "DEHAM"
    assert rfq.container_type == "40HC"
    assert rfq.cargo_category == "Textiles"
    assert telemetry.estimated_cost_usd == 0.0

    lsp = LSPProfile(
        lsp_id="LSP-FWD-MUM-01",
        company_name="Seaways Global Logistics Pvt Ltd",
        service_category=ServiceCategory.FREIGHT_FORWARDER,
        supported_locodes=["INNSA", "DEHAM"],
        trade_lanes=["INNSA-DEHAM"],
        cargo_specialties=["Textiles"],
        certifications=["AEO"],
        hs_track_records={"6109": 42},
        quote_variance_pct=1.8,
        free_detention_days=14,
        surcharges_itemized=True,
        avg_sla_score=94.0,
        on_time_rate=0.96,
        preferred_channel=ChannelType.EMAIL,
    )
    matches = orch.matching.match_partners(rfq, [lsp])
    explained = orch.nlp.explain_matches(rfq, matches, hs_chapter="6109")
    assert "HS-6109: 42 clearances" in (explained[0].ai_tradeoff_summary or "")
    assert "14d free detention" in (explained[0].ai_tradeoff_summary or "")


def test_hinglish_paste_to_confirm() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    proposal, telemetry = orch.paste_confirm.propose(
        "Bhaiya SHP-1001 MH04AB1234 100 cartons 1320 kgs port pahunch gaya"
    )
    assert proposal.requires_human_confirmation is True
    assert proposal.proposed_fields["shipment_id"] == "SHP-1001"
    assert proposal.proposed_fields["vehicle_no"] == "MH04AB1234"
    assert proposal.proposed_fields["package_count"] == 100
    assert proposal.proposed_fields["gross_weight_kg"] == 1320.0
    assert proposal.proposed_fields["target_status"] == ShipmentStatus.GATE_IN.value
    assert telemetry.estimated_cost_usd == 0.0


def test_one_click_rfq_dispatch_and_whatsapp_webhook() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)
    shipment = _sample_shipment()

    lsps = [
        LSPProfile(
            lsp_id="LSP-FWD-MUM-01",
            company_name="Seaways Global Logistics Pvt Ltd",
            service_category=ServiceCategory.FREIGHT_FORWARDER,
            supported_locodes=["INNSA", "DEHAM"],
            trade_lanes=["INNSA-DEHAM"],
            cargo_specialties=["Textiles"],
            avg_sla_score=94.0,
            on_time_rate=0.96,
            preferred_channel=ChannelType.EMAIL,
        ),
        LSPProfile(
            lsp_id="LSP-CHA-INNSA-01",
            company_name="Apex Customs",
            service_category=ServiceCategory.CUSTOMS_BROKER,
            supported_locodes=["INNSA"],
            trade_lanes=["INNSA-DEHAM"],
            cargo_specialties=["Textiles"],
            avg_sla_score=91.0,
            on_time_rate=0.93,
            preferred_channel=ChannelType.WHATSAPP,
        ),
    ]

    receipts = orch.dispatcher.dispatch_one_click_rfq(
        shipment,
        lsps,
        channels=[ChannelType.EMAIL, ChannelType.WHATSAPP, ChannelType.LOGISYS_WEBHOOK],
    )
    assert len(receipts) == 2
    assert receipts[0].status == "simulated_sent"
    assert receipts[1].channel == ChannelType.WHATSAPP

    wa_webhook = {
        "entry": [
            {
                "changes": [
                    {
                        "value": {
                            "messages": [
                                {
                                    "from": "LSP-CHA-INNSA-01",
                                    "text": {"body": "SHP-2026-001 LEO granted today"},
                                }
                            ]
                        }
                    }
                ]
            }
        ]
    }
    ingest_req = orch.dispatcher.parse_whatsapp_cloud_webhook(wa_webhook)
    res = orch.ingestion.ingest(ingest_req)
    assert res["kind"] == "milestone"
    assert res["parsed"]["target_status"] == ShipmentStatus.LEO_GRANTED.value


def test_semantic_cargo_matching_and_live_fx() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    apparel_lsp = LSPProfile(
        lsp_id="LSP-APPAREL-01",
        company_name="Allcargo Apparel Logistics",
        service_category=ServiceCategory.FREIGHT_FORWARDER,
        supported_locodes=["INNSA", "DEHAM"],
        trade_lanes=["INNSA-DEHAM"],
        cargo_specialties=["RMG & Cotton Apparel"],
        avg_sla_score=90.0,
        on_time_rate=0.92,
        preferred_channel=ChannelType.EMAIL,
    )
    machinery_lsp = LSPProfile(
        lsp_id="LSP-MACH-02",
        company_name="Heavy Project Movers",
        service_category=ServiceCategory.FREIGHT_FORWARDER,
        supported_locodes=["INNSA", "DEHAM"],
        trade_lanes=["INNSA-DEHAM"],
        cargo_specialties=["Heavy Industrial Steel Machinery"],
        avg_sla_score=90.0,
        on_time_rate=0.92,
        preferred_channel=ChannelType.EMAIL,
    )

    matches = orch.matching.match_partners(
        RFQDispatchRequest(
            shipment_id="SHP-1001",
            origin_locode="INNSA",
            destination_locode="DEHAM",
            service_category=ServiceCategory.FREIGHT_FORWARDER,
            container_type="40HC",
            cargo_category="cotton knitted T-shirts",
        ),
        [machinery_lsp, apparel_lsp],
        use_semantic_ai=True,
    )
    assert len(matches) == 2
    assert matches[0].lsp.lsp_id == "LSP-APPAREL-01"

    fx_table, _source = get_live_fx_to_inr()
    assert fx_table[Currency.INR] == 1.0
    assert fx_table[Currency.USD] > 50.0
    assert fx_table[Currency.EUR] > fx_table[Currency.USD]


def test_adversarial_edge_cases_and_guardrails() -> None:
    bus = AgentEventBus()
    orch = AgenticOrchestrator(bus=bus)

    # 1. "cold chain" must NOT match "cha" -> customs_broker
    rfq, _ = orch.nlp.parse_intent_to_rfq(
        "Need cold chain freight forwarder from JNPT to Hamburg",
        default_shipment_id="SHP-1001",
    )
    assert rfq.service_category == ServiceCategory.FREIGHT_FORWARDER

    # 2. IngestionWorkflowAgent must parse SHP-1001 (single-hyphen ID)
    wa = orch.ingestion.ingest(
        ChannelIngestRequest(
            company_id="LSP-CHA-INNSA-01",
            channel=ChannelType.WHATSAPP,
            raw_text="SHP-1001 LEO granted at JNPT",
        )
    )
    assert wa["parsed"]["shipment_id"] == "SHP-1001"
    assert wa["parsed"]["target_status"] == ShipmentStatus.LEO_GRANTED.value

    # 3. Empty channels list in dispatch_one_click_rfq must not raise IndexError
    shipment = _sample_shipment()
    lsp = LSPProfile(
        lsp_id="LSP-1",
        company_name="Maersk Line",
        service_category=ServiceCategory.FREIGHT_FORWARDER,
        supported_locodes=["INNSA"],
        trade_lanes=["INNSA-DEHAM"],
        cargo_specialties=["Textiles"],
        avg_sla_score=92.0,
        on_time_rate=0.95,
        preferred_channel=ChannelType.EMAIL,
    )
    receipts = orch.dispatcher.dispatch_one_click_rfq(shipment, [lsp], channels=[])
    assert len(receipts) == 1

    # 4. Missing mandatory docs blocks CUSTOMS_FILED
    shipment.status = ShipmentStatus.BOOKED
    shipment.available_docs = ["commercial_invoice"]  # missing packing_list
    ok, reason, ticket = orch.coordinator.apply_milestone(
        shipment,
        MilestoneUpdateRequest(
            shipment_id=shipment.shipment_id,
            target_status=ShipmentStatus.CUSTOMS_FILED,
            actor_role=ServiceCategory.CUSTOMS_BROKER,
            source_channel=ChannelType.XPORTPRO,
        ),
    )
    assert ok is False
    assert "packing_list" in reason
    assert ticket is not None

