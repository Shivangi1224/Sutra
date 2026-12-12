"""End-to-End & RBAC Smoke Verification Suite (Orchestrator — @mihirkamat03).

Tests the integrated FastAPI application (Anuj Backend Core + Yash Agentic + Mihir Schemas)
using FastAPI's in-process TestClient—no separate running server required.
"""

import sys
import unittest
from pathlib import Path

ROOT_DIR = str(Path(__file__).resolve().parents[1])
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

try:
    from fastapi.testclient import TestClient
    from backend.main import app

    FASTAPI_READY = True
except Exception as exc:  # pragma: no cover - surfaced clearly if deps missing
    FASTAPI_READY = False
    IMPORT_ERROR = str(exc)


@unittest.skipUnless(FASTAPI_READY, "FastAPI/SQLModel dependencies not installed in current Python env")
class EndToEndRBACSmokeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._ctx = TestClient(app)
        cls.client = cls._ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._ctx.__exit__(None, None, None)

    def test_01_health_and_seeded_shipments(self) -> None:
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

        shipments = self.client.get("/api/shipments").json()
        self.assertTrue(len(shipments) >= 1)
        self.shipment_id = shipments[0]["shipment_id"]

    def test_02_rbac_role_lens_strips_prices_for_transporter_and_buyer(self) -> None:
        shipments = self.client.get("/api/shipments").json()
        sid = shipments[0]["shipment_id"]

        exporter_view = self.client.get(f"/api/shipments/{sid}/lens/exporter").json()
        transporter_view = self.client.get(f"/api/shipments/{sid}/lens/transporter").json()
        buyer_view = self.client.get(f"/api/shipments/{sid}/lens/buyer_guest").json()

        self.assertIn("invoice_total", exporter_view)
        for forbidden in ("invoice_total", "unit_price", "line_total"):
            self.assertNotIn(forbidden, transporter_view)
            self.assertNotIn(forbidden, buyer_view)

        extract = self.client.get(f"/api/shipments/{sid}/transport-extract").json()
        self.assertNotIn("invoice_total", extract)
        self.assertGreater(extract["total_packages"], 0)

    def test_03_live_fx_currency_settings_roundtrip(self) -> None:
        r = self.client.get("/api/settings/currency")
        self.assertEqual(r.status_code, 200)

        upd = self.client.put(
            "/api/settings/currency",
            json={"user_id": "default_exporter", "default_currency": "USD", "refresh_fx": False},
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["default_currency"], "USD")
        self.assertIn("INR", upd.json()["fx_rates_to_inr"])

    def test_04_one_click_rfq_dispatch_and_matching(self) -> None:
        shipments = self.client.get("/api/shipments").json()
        sid = shipments[0]["shipment_id"]

        lsps = self.client.get("/api/lsps").json()
        self.assertTrue(len(lsps) >= 1)
        self.assertIn("hs_track_records", lsps[0])
        self.assertIn("quote_variance_pct", lsps[0])

        resp = self.client.post(
            "/api/rfqs/one-click",
            json={
                "shipment_id": sid,
                "service_categories": ["freight_forwarder", "customs_broker", "transporter"],
                "max_providers_per_category": 2,
                "dispatch_via_channels": ["email", "whatsapp", "logisys_webhook"],
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(len(resp.json()) >= 1)

        nlp = self.client.post(
            "/api/match/nlp",
            json={
                "query": "Need 20GP textile forwarder from JNPT to Jebel Ali",
                "shipment_id": sid,
                "hs_chapter": "6109",
            },
        )
        self.assertEqual(nlp.status_code, 200)
        body = nlp.json()
        self.assertEqual(body["parsed_rfq"]["origin_locode"], "INNSA")
        self.assertEqual(body["parsed_rfq"]["destination_locode"], "AEJEA")
        if body["matches"]:
            self.assertTrue(bool(body["matches"][0]["ai_tradeoff_summary"]))

    def test_05_quote_lock_blocks_rate_drift(self) -> None:
        shipments = self.client.get("/api/shipments").json()
        sid = shipments[0]["shipment_id"]
        quotes = self.client.get(f"/api/shipments/{sid}/quotes").json()
        if not quotes:
            self.skipTest("No seeded quotes on first shipment")

        qid = quotes[0]["quote_id"]
        locked_total = quotes[0]["total_inr"]
        r1 = self.client.post(f"/api/quotes/{qid}/lock", json={"inclusions": ["Ocean Freight"]})
        self.assertEqual(r1.status_code, 200)

        # Attempt +20% silent drift -> must return 409
        r2 = self.client.post(
            f"/api/quotes/{qid}/lock",
            json={"attempted_total_inr": round(locked_total * 1.2, 2)},
        )
        self.assertEqual(r2.status_code, 409)
        self.assertTrue(r2.json()["detail"]["is_blocked"])

    def test_06_magic_link_guest_tally_conflict_and_immediate_revoke(self) -> None:
        shipments = self.client.get("/api/shipments").json()
        sid = shipments[0]["shipment_id"]

        created = self.client.post(
            "/api/guest-tokens",
            json={"shipment_id": sid, "lens": "transporter", "label": "Ramesh Driver", "expires_hours": 24},
        )
        self.assertEqual(created.status_code, 201)
        token = created.json()["token"]

        view = self.client.get(f"/api/guest/{token}")
        self.assertEqual(view.status_code, 200)
        self.assertNotIn("invoice_total", view.json()["passport"])

        # Idempotent tally submission with client_seq_id
        tally_payload = {
            "vehicle_no": "MH04-AB-1234",
            "package_count": 18,
            "condition": "short",
            "client_seq_id": "seq-smoke-001",
        }
        t1 = self.client.post(f"/api/guest/{token}/tally", json=tally_payload)
        self.assertEqual(t1.status_code, 200)
        self.assertIsNotNone(t1.json()["conflict"])

        t2 = self.client.post(f"/api/guest/{token}/tally", json=tally_payload)
        self.assertEqual(t2.status_code, 200)
        self.assertTrue(t2.json()["idempotent"])

        # Immediate revoke -> 403
        rev = self.client.delete(f"/api/guest-tokens/{token}")
        self.assertEqual(rev.status_code, 200)
        after = self.client.get(f"/api/guest/{token}")
        self.assertEqual(after.status_code, 403)

    def test_07_paste_confirm_and_whatsapp_webhook(self) -> None:
        p = self.client.post(
            "/api/ai/paste-confirm",
            json={
                "company_id": "LSP-TR-001",
                "raw_text": "SHP-1001 truck MH04-AB-1234 delayed 6 hr at Panvel",
            },
        )
        self.assertEqual(p.status_code, 200)
        self.assertTrue(p.json()["requires_human_confirmation"])

        w = self.client.post(
            "/api/webhooks/whatsapp",
            json={
                "entry": [
                    {
                        "changes": [
                            {
                                "value": {
                                    "messages": [
                                        {
                                            "from": "LSP-CHA-001",
                                            "text": {"body": "SHP-1001 LEO granted"},
                                        }
                                    ]
                                }
                            }
                        ]
                    }
                ]
            },
        )
        self.assertEqual(w.status_code, 200)
        self.assertEqual(w.json()["status"], "parsed")


if __name__ == "__main__":
    unittest.main()
