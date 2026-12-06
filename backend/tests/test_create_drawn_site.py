"""Tests for saving a site drawn by a user and loading its satellite data from Earth Engine."""

import unittest
import uuid
from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from app.integrations.gee.aggregator import bundle_to_snapshot_rows
from app.integrations.gee.client import GEEClientError
from app.models.spatial import SiteCategory
from app.schemas.site import GeoJSONPolygon, SiteCreateRequest
from app.services.site_service import SiteService

CLUJ_RING = [
    [23.5750, 46.7980],
    [23.5800, 46.7980],
    [23.5800, 46.8010],
    [23.5750, 46.8010],
    [23.5750, 46.7980],
]

EARTH_ENGINE_BUNDLE = {
    "geometry": {"area_hectares": 12.7},
    "historical_landsat": [{"year": 2005, "ndvi": 0.61, "lst_celsius": 27.2}],
    "optical_sentinel2": [
        {"date": "2026-06-01", "ndvi": 0.55},
        {"date": "2026-06-01", "ndvi": 0.57},
        {"date": "2026-07-01", "ndvi": 0.31},
    ],
    "radar_sentinel1": [{"date": "2026-06-03", "sar_vv": -10.2, "sar_vh": -16.4}],
}


class TestBundleToSnapshotRows(unittest.TestCase):
    """Earth Engine field names are turned into satellite_snapshots columns."""

    def test_rows_have_table_columns(self) -> None:
        rows = bundle_to_snapshot_rows(EARTH_ENGINE_BUNDLE)

        landsat = rows[0]
        self.assertEqual(landsat["sensor"], "LANDSAT")
        self.assertEqual(landsat["observation_date"], date(2005, 7, 15))
        self.assertEqual(landsat["ndvi_mean"], 0.61)
        self.assertEqual(landsat["lst_celsius"], 27.2)

        radar = next(row for row in rows if row["sensor"] == "SENTINEL-1")
        self.assertEqual(radar["sar_vv_db"], -10.2)
        self.assertEqual(radar["sar_vh_db"], -16.4)

    def test_same_sensor_and_day_is_kept_once(self) -> None:
        rows = bundle_to_snapshot_rows(EARTH_ENGINE_BUNDLE)
        june_optical = [
            row for row in rows
            if row["sensor"] == "SENTINEL-2" and row["observation_date"] == date(2026, 6, 1)
        ]
        self.assertEqual(len(june_optical), 1)
        self.assertEqual(june_optical[0]["ndvi_mean"], 0.57)

    def test_rows_are_sorted_by_date(self) -> None:
        dates = [row["observation_date"] for row in bundle_to_snapshot_rows(EARTH_ENGINE_BUNDLE)]
        self.assertEqual(dates, sorted(dates))

    def test_empty_bundle_gives_no_rows(self) -> None:
        self.assertEqual(bundle_to_snapshot_rows({}), [])


class TestCreateDrawnSite(unittest.TestCase):
    """SiteService.create_and_analyze_site with Earth Engine mocked."""

    def setUp(self) -> None:
        self.repo = MagicMock()
        self.site_id = uuid.uuid4()
        self.repo.create_site.return_value = SimpleNamespace(id=self.site_id)
        self.repo.get_snapshots_for_site.return_value = []
        self.service = SiteService(db=MagicMock())
        self.service.site_repo = self.repo
        self.service.get_monitored_site = MagicMock(return_value="site detail")

    def payload(self, sector: str = "Retail Park") -> SiteCreateRequest:
        return SiteCreateRequest(
            name="Teren desenat",
            city="Cluj-Napoca",
            sector_type=sector,
            geometry=GeoJSONPolygon(coordinates=[CLUJ_RING]),
            run_live_gee=True,
        )

    @patch("app.services.site_service.fetch_full_site_telemetry", return_value=EARTH_ENGINE_BUNDLE)
    def test_satellite_data_is_saved_for_new_site(self, mock_fetch) -> None:
        result = self.service.create_and_analyze_site(self.payload())

        self.assertEqual(result, "site detail")
        kwargs = mock_fetch.call_args.kwargs
        self.assertEqual(kwargs["polygon_coords"], [CLUJ_RING])
        self.assertEqual(kwargs["historical_start_year"], 2000)

        saved_rows = self.repo.upsert_snapshots.call_args.args[1]
        self.assertEqual(self.repo.upsert_snapshots.call_args.args[0], self.site_id)
        self.assertEqual({row["sensor"] for row in saved_rows}, {"LANDSAT", "SENTINEL-2", "SENTINEL-1"})

    @patch(
        "app.services.site_service.fetch_full_site_telemetry",
        side_effect=GEEClientError("Earth Engine not initialized"),
    )
    def test_site_is_kept_when_earth_engine_fails(self, _mock_fetch) -> None:
        result = self.service.create_and_analyze_site(self.payload())

        self.assertEqual(result, "site detail")
        self.repo.create_site.assert_called_once()
        self.repo.upsert_snapshots.assert_not_called()

    @patch("app.services.site_service.fetch_full_site_telemetry", return_value=EARTH_ENGINE_BUNDLE)
    def test_sector_with_space_gets_the_right_category(self, _mock_fetch) -> None:
        self.service.create_and_analyze_site(self.payload(sector="Retail Park"))
        self.assertEqual(self.repo.create_site.call_args.kwargs["category"], SiteCategory.RETAIL_PARK)

        self.service.create_and_analyze_site(self.payload(sector="Office Hub"))
        self.assertEqual(self.repo.create_site.call_args.kwargs["category"], SiteCategory.OFFICE_HUB)


if __name__ == "__main__":
    unittest.main()
