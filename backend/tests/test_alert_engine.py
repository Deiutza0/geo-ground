import unittest
import uuid
from datetime import date, datetime, timezone

from app.models.spatial import AlertSeverity, SatelliteSnapshot
from app.services.alert_engine import (
    AlertEngine,
    AlertThresholds,
    TelemetryObservation,
)


class TestAlertEngine(unittest.TestCase):
    """Unit tests for multi-sensor NDVI + SAR early-warning signal detection."""

    def setUp(self) -> None:
        self.engine = AlertEngine()

    def _obs(
        self,
        month: int,
        day: int = 1,
        ndvi: float | None = 0.65,
        vv: float | None = -11.5,
        vh: float | None = -17.5,
        quality: float = 0.95,
        year: int = 2025,
    ) -> TelemetryObservation:
        return TelemetryObservation(
            observation_date=datetime(year, month, day, tzinfo=timezone.utc),
            ndvi_mean=ndvi,
            sar_vv_db=vv,
            sar_vh_db=vh,
            valid_pixel_ratio=quality,
        )

    def _summer_recent(self, ndvi: float, vv: float, vh: float = -17.5) -> list[TelemetryObservation]:
        """Four recent observations from May to August: a change that lasts more than 3 months."""
        return [self._obs(month, ndvi=ndvi, vv=vv, vh=vh) for month in (5, 6, 7, 8)]

    def test_baseline_stable_returns_green(self) -> None:
        baseline = [self._obs(3, ndvi=0.68, vv=-11.8), self._obs(4, ndvi=0.66, vv=-11.6)]
        recent = self._summer_recent(ndvi=0.64, vv=-11.4)

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.severity, AlertSeverity.GREEN)
        self.assertEqual(result.signal_type, "BASELINE_STABLE")
        self.assertEqual(result.change_duration_days, 0)
        self.assertGreaterEqual(result.confidence_score, 0.75)

    def test_conversion_lasting_3_months_with_radar_is_amber(self) -> None:
        baseline = [self._obs(3, ndvi=0.72, vv=-12.4, vh=-18.5)]
        recent = self._summer_recent(ndvi=0.28, vv=-9.0, vh=-15.8)

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.severity, AlertSeverity.AMBER)
        self.assertEqual(result.signal_type, "CONVERSION_ACTIVE")
        self.assertTrue(result.confirmed_by_radar)
        self.assertGreaterEqual(result.change_duration_days, 90)
        self.assertFalse(result.winter_uncertain)
        self.assertGreaterEqual(result.confidence_score, 0.88)

    def test_structural_expansion_lasting_3_months_is_amber(self) -> None:
        baseline = [self._obs(3, ndvi=0.22, vv=-12.2, vh=-18.0)]
        recent = self._summer_recent(ndvi=0.20, vv=-8.6, vh=-15.4)

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.severity, AlertSeverity.AMBER)
        self.assertEqual(result.signal_type, "STRUCTURAL_EXPANSION")
        self.assertAlmostEqual(result.sar_vv_delta_db, 3.6, places=2)

    def test_change_shorter_than_3_months_is_not_an_alert(self) -> None:
        baseline = [self._obs(3, ndvi=0.72, vv=-12.4)]
        recent = [self._obs(6, 1, ndvi=0.28, vv=-9.0), self._obs(7, 15, ndvi=0.27, vv=-9.1)]

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.severity, AlertSeverity.GREEN)
        self.assertEqual(result.signal_type, "CHANGE_PENDING")
        self.assertEqual(result.change_duration_days, 44)

    def test_change_that_goes_back_to_normal_restarts_the_count(self) -> None:
        baseline = [self._obs(3, ndvi=0.72, vv=-12.4)]
        recent = [
            self._obs(4, ndvi=0.28, vv=-9.0),
            self._obs(5, ndvi=0.70, vv=-12.3),
            self._obs(7, ndvi=0.28, vv=-9.0),
            self._obs(8, ndvi=0.27, vv=-9.1),
        ]

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.change_duration_days, 31)
        self.assertEqual(result.signal_type, "CHANGE_PENDING")

    def test_vegetation_drop_without_radar_is_not_an_alert(self) -> None:
        baseline = [self._obs(3, ndvi=0.70, vv=-12.0)]
        recent = self._summer_recent(ndvi=0.30, vv=-11.9)

        result = self.engine.evaluate(baseline, recent)
        self.assertEqual(result.severity, AlertSeverity.GREEN)
        self.assertEqual(result.signal_type, "LAND_CLEARING")
        self.assertFalse(result.confirmed_by_radar)
        self.assertLess(result.ndvi_delta_pct, -50.0)

    def test_winter_observations_are_marked_uncertain(self) -> None:
        baseline = [self._obs(9, ndvi=0.72, vv=-12.4, year=2024)]
        winter_recent = [
            self._obs(11, ndvi=0.28, vv=-9.0, year=2024),
            self._obs(12, ndvi=0.27, vv=-9.0, year=2024),
            self._obs(1, ndvi=0.26, vv=-9.1),
            self._obs(2, ndvi=0.27, vv=-9.0),
        ]
        summer_baseline = [self._obs(3, ndvi=0.72, vv=-12.4)]
        summer_recent = self._summer_recent(ndvi=0.28, vv=-9.0)

        winter = self.engine.evaluate(baseline, winter_recent)
        summer = self.engine.evaluate(summer_baseline, summer_recent)

        self.assertTrue(winter.winter_uncertain)
        self.assertIn("Uncertain", winter.rationale)
        self.assertFalse(summer.winter_uncertain)
        self.assertLess(winter.confidence_score, summer.confidence_score)

    def test_cloud_cover_low_quality_reduces_confidence(self) -> None:
        baseline = [self._obs(3, ndvi=0.70, vv=-12.0, quality=0.95)]
        clear_recent = [self._obs(m, ndvi=0.30, vv=-9.0, quality=0.95) for m in (5, 6, 7, 8)]
        cloudy_recent = [self._obs(m, ndvi=0.30, vv=-9.0, quality=0.45) for m in (5, 6, 7, 8)]

        clear_res = self.engine.evaluate(baseline, clear_recent)
        cloudy_res = self.engine.evaluate(baseline, cloudy_recent)
        self.assertGreater(clear_res.confidence_score, cloudy_res.confidence_score)

    def test_custom_thresholds_respected(self) -> None:
        strict_engine = AlertEngine(
            thresholds=AlertThresholds(sar_vv_spike_db_threshold=1.0, min_change_days=30)
        )
        baseline = [self._obs(3, vv=-11.5)]
        recent = [self._obs(6, 1, vv=-10.0), self._obs(7, 15, vv=-10.1)]

        self.assertEqual(self.engine.evaluate(baseline, recent).severity, AlertSeverity.GREEN)
        self.assertEqual(strict_engine.evaluate(baseline, recent).severity, AlertSeverity.AMBER)

    def test_evaluate_orm_snapshots_helper(self) -> None:
        site_id = uuid.uuid4()
        rows = [
            (date(2025, 3, 1), 0.66, -11.8),
            (date(2025, 4, 1), 0.64, -11.7),
            (date(2025, 5, 1), 0.65, -11.8),
            (date(2025, 6, 1), 0.25, -8.5),
            (date(2025, 9, 15), 0.24, -8.4),
        ]
        snapshots = [
            SatelliteSnapshot(
                site_id=site_id,
                sensor="SENTINEL_2",
                observation_date=obs_date,
                ndvi_mean=ndvi,
                sar_vv_db=vv,
                valid_pixel_ratio=0.95,
            )
            for obs_date, ndvi, vv in rows
        ]

        alert = self.engine.evaluate_snapshots(site_id=site_id, snapshots=snapshots, split_ratio=0.6)
        self.assertEqual(alert.site_id, site_id)
        self.assertEqual(alert.severity, AlertSeverity.AMBER)
        self.assertEqual(alert.signal_type, "CONVERSION_ACTIVE")
        self.assertEqual(alert.change_duration_days, 106)
        self.assertTrue(alert.confirmed_by_radar)
        self.assertFalse(alert.winter_uncertain)

    def test_empty_window_raises_value_error(self) -> None:
        with self.assertRaises(ValueError):
            self.engine.evaluate([], [self._obs(1)])


if __name__ == "__main__":
    unittest.main()
