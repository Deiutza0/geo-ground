from datetime import date
import unittest
from unittest.mock import MagicMock
from types import SimpleNamespace

from app.integrations.llm.client import LLMGenerationResult
from app.schemas.intelligence import SiteChatRequest
from app.services.intelligence_service import IntelligenceService, SiteNotFoundError


class TestIntelligenceService(unittest.TestCase):
    """
    Tests verifying spatial data loading, error handling, and response assembly.
    """
    def setUp(self) -> None:
        self.mock_db = MagicMock()
        self.mock_repo = MagicMock()
        self.mock_llm = MagicMock()

        self.fake_site = SimpleNamespace(
            id="22222222-2222-2222-2222-222222222222",
            name="Pipera Nord Retail Park",
            city="Bucharest",
            area_hectares=8.2,
        )
        self.fake_alert = SimpleNamespace(
            signal_type="LAND_CLEARING",
            severity="AMBER",
            confidence_score=0.87,
            ndvi_baseline=0.61,
            ndvi_current=0.22,
            ndvi_delta=-0.39,
            sar_vv_delta_db=0.4,
            sar_vh_delta_db=0.2,
            lst_current_c=29.5,
            lst_delta_c=1.9,
            observation_window="2026-09-01 to 2026-10-20",
        )
        self.fake_snapshots = [
            SimpleNamespace(
                observation_date=date(2012, 7, 15),
                sensor="LANDSAT",
                ndvi_mean=0.64,
                sar_vv_db=None,
                lst_celsius=27.1,
            ),
            SimpleNamespace(
                observation_date=date(2026, 10, 15),
                sensor="SENTINEL-2",
                ndvi_mean=0.22,
                sar_vv_db=-11.2,
                lst_celsius=29.5,
            ),
        ]

        self.service = IntelligenceService(
            db=self.mock_db,
            site_repository=self.mock_repo,
            llm_client=self.mock_llm,
        )

    def test_get_site_executive_summary_success(self) -> None:
        """
        Test that the service returns a valid response when all dependencies are met.
        """
        self.mock_repo.get_site_by_id.return_value.first.return_value = self.fake_site
        self.mock_repo.get_latest_alert.return_value = self.fake_alert
        self.mock_repo.get_snapshots_for_site.return_value = self.fake_snapshots
        self.mock_llm.generate_executive_summary.return_value = LLMGenerationResult(
            text="Vegetation clearing confirmed across 8.2 ha in Pipera Nord.",
            provider="gemini:gemini-2.5-flash",
        )

        response = self.service.get_site_executive_summary(self.fake_site.id)

        self.assertEqual(response.site_name, "Pipera Nord Retail Park")
        self.assertEqual(response.signal_type, "LAND_CLEARING")
        self.assertEqual(response.severity, "AMBER")
        self.assertIn("NDVI -0.39", response.key_signals)
        self.assertEqual(response.provider_used, "gemini:gemini-2.5-flash")

    def test_answer_site_chat_passes_active_year_and_metrics(self) -> None:
        """
        Test that the service passes the active year and metrics to the LLM.
        """
        self.mock_repo.get_site_by_id.return_value.first.return_value = self.fake_site
        self.mock_repo.get_latest_alert.return_value = self.fake_alert
        self.mock_repo.get_snapshots_for_site.return_value = self.fake_snapshots
        self.mock_llm.generate_chat_reply.return_value = LLMGenerationResult(
            text="In 2012, Landsat recorded dense vegetation (NDVI 0.64).",
            provider="gemini:gemini-2.5-flash",
        )

        req = SiteChatRequest(
            message="How did this parcel look in 2012?",
            active_year=2012,
        )
        res = self.service.answer_site_chat(self.fake_site.id, req)

        self.assertEqual(res.referenced_metrics["ndvi_delta"], -0.39)
        self.assertIn("2012", res.reply)
        called_telemetry = self.mock_llm.generate_chat_reply.call_args.kwargs["telemetry"]
        self.assertIn("2012-07-15", called_telemetry.historical_trend_notes)

    def test_raises_site_not_found_when_missing(self) -> None:
        """
        Test that the service raises a SiteNotFoundError when the site is not found.
        """
        self.mock_repo.get_site_by_id.return_value.first.return_value = None

        with self.assertRaises(SiteNotFoundError):
            self.service.get_site_executive_summary("99999999-9999-9999-9999-999999999999")

    def test_invalid_site_id_raises_site_not_found(self) -> None:
        """
        An id that is not a UUID is treated as a missing site, not as a crash.
        """
        with self.assertRaises(SiteNotFoundError):
            self.service.get_site_executive_summary("not-a-uuid")

        self.mock_repo.get_site_by_id.assert_not_called()

    def test_real_site_name_is_used(self) -> None:
        """
        The repository returns a query result; the service must read the site out of it.
        """
        self.mock_repo.get_site_by_id.return_value.first.return_value = self.fake_site
        self.mock_repo.get_latest_alert.return_value = None
        self.mock_repo.get_snapshots_for_site.return_value = []

        telemetry = self.service._load_site_telemetry(self.fake_site.id)

        self.assertEqual(telemetry.site_name, "Pipera Nord Retail Park")
        self.assertEqual(telemetry.city, "Bucharest")
        self.assertEqual(telemetry.area_hectares, 8.2)

    def test_database_alert_fields_are_read(self) -> None:
        """
        The SiteAlert table stores ndvi_delta_pct and sar_vv_delta_db; both must reach the AI.
        """
        db_alert = SimpleNamespace(
            signal_type="CONVERSION_ACTIVE",
            severity="AMBER",
            confidence_score=0.8,
            ndvi_delta_pct=-42.5,
            sar_vv_delta_db=0.0,
        )
        self.mock_repo.get_site_by_id.return_value.first.return_value = self.fake_site
        self.mock_repo.get_latest_alert.return_value = db_alert
        self.mock_repo.get_snapshots_for_site.return_value = []

        telemetry = self.service._load_site_telemetry(self.fake_site.id)

        self.assertEqual(telemetry.ndvi_delta_pct, -42.5)
        self.assertEqual(telemetry.ndvi_change_text(), "-42.5%")
        self.assertEqual(telemetry.sar_vv_delta_db, 0.0)

    def test_snapshot_radar_and_heat_are_in_history_notes(self) -> None:
        """
        Snapshot columns are sar_vv_db and lst_celsius; the year notes must show their values.
        """
        self.mock_repo.get_site_by_id.return_value.first.return_value = self.fake_site
        self.mock_repo.get_latest_alert.return_value = None
        self.mock_repo.get_snapshots_for_site.return_value = self.fake_snapshots

        telemetry = self.service._load_site_telemetry(self.fake_site.id, active_year=2026)

        self.assertIn("VV=-11.2 dB", telemetry.historical_trend_notes)
        self.assertIn("LST=29.5 °C", telemetry.historical_trend_notes)


if __name__ == "__main__":
    unittest.main()