"""Unit tests for the satellite map layers (NDVI, SAR, LST) with Earth Engine mocked."""

import unittest
from unittest.mock import MagicMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.v1.router import api_router
from app.integrations.gee import map_layers
from app.integrations.gee.client import GEEClientError
from app.integrations.gee.map_layers import (
    LayerNotAvailableError,
    build_layer,
    get_layer_tile_url,
)

TILE_URL = "https://earthengine.googleapis.com/v1/projects/demo/maps/abc/tiles/{z}/{x}/{y}"


def fake_image() -> MagicMock:
    image = MagicMock()
    image.select.return_value = image
    image.getMapId.return_value = {"tile_fetcher": MagicMock(url_format=TILE_URL)}
    return image


class TestBuildLayer(unittest.TestCase):
    """Which satellite is used for each layer and year."""

    def setUp(self) -> None:
        map_layers.tile_url_cache.clear()
        self.s2 = patch.object(map_layers, "sentinel2_ndvi_image", return_value=fake_image()).start()
        self.s1 = patch.object(map_layers, "sentinel1_vv_image", return_value=fake_image()).start()
        self.landsat = patch.object(map_layers, "landsat_summer_image", return_value=fake_image()).start()
        self.addCleanup(patch.stopall)

    def test_ndvi_uses_sentinel2_from_2017(self) -> None:
        _, sensor = build_layer("ndvi", 2020)
        self.assertEqual(sensor, "Sentinel-2")
        self.s2.assert_called_once_with(2020)

    def test_ndvi_uses_landsat_before_2017(self) -> None:
        _, sensor = build_layer("ndvi", 2010)
        self.assertEqual(sensor, "Landsat")
        self.landsat.return_value.select.assert_called_with("NDVI")

    def test_sar_uses_sentinel1(self) -> None:
        _, sensor = build_layer("sar", 2018)
        self.assertEqual(sensor, "Sentinel-1")

    def test_sar_before_2015_is_not_available(self) -> None:
        with self.assertRaises(LayerNotAvailableError):
            build_layer("sar", 2012)

    def test_lst_uses_landsat_thermal_band(self) -> None:
        _, sensor = build_layer("lst", 2005)
        self.assertEqual(sensor, "Landsat")
        self.landsat.return_value.select.assert_called_with("LST_C")

    def test_tile_url_is_returned_and_cached(self) -> None:
        first = get_layer_tile_url("ndvi", 2021)
        second = get_layer_tile_url("ndvi", 2021)

        self.assertEqual(first, (TILE_URL, "Sentinel-2"))
        self.assertEqual(second, first)
        self.s2.assert_called_once()

    def test_cached_link_is_renewed_after_one_hour(self) -> None:
        with patch.object(map_layers.time, "monotonic", return_value=1000.0):
            get_layer_tile_url("sar", 2020)
        with patch.object(map_layers.time, "monotonic", return_value=1000.0 + 59 * 60):
            get_layer_tile_url("sar", 2020)
        self.assertEqual(self.s1.call_count, 1)

        with patch.object(map_layers.time, "monotonic", return_value=1000.0 + 61 * 60):
            get_layer_tile_url("sar", 2020)
        self.assertEqual(self.s1.call_count, 2)

    def test_earth_engine_error_becomes_client_error(self) -> None:
        self.s2.return_value.getMapId.side_effect = Exception("not initialized")
        with self.assertRaises(GEEClientError):
            get_layer_tile_url("ndvi", 2022)


class TestMapLayerEndpoint(unittest.TestCase):
    """GET /api/v1/map-layers/{layer}?year=..."""

    def setUp(self) -> None:
        app = FastAPI()
        app.include_router(api_router)
        self.client = TestClient(app)

    @patch("app.api.v1.endpoints.map_layers.get_layer_tile_url", return_value=(TILE_URL, "Sentinel-2"))
    def test_returns_tile_url_and_legend(self, _mock) -> None:
        response = self.client.get("/api/v1/map-layers/ndvi?year=2020")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["tile_url"], TILE_URL)
        self.assertEqual(body["sensor"], "Sentinel-2")
        self.assertEqual(body["legend"]["label"], "Vegetation (NDVI)")
        self.assertEqual(len(body["legend"]["palette"]), 6)

    @patch(
        "app.api.v1.endpoints.map_layers.get_layer_tile_url",
        side_effect=LayerNotAvailableError("No sar images for 2010."),
    )
    def test_year_without_images_is_404(self, _mock) -> None:
        response = self.client.get("/api/v1/map-layers/sar?year=2010")
        self.assertEqual(response.status_code, 404)

    @patch(
        "app.api.v1.endpoints.map_layers.get_layer_tile_url",
        side_effect=GEEClientError("not initialized"),
    )
    def test_earth_engine_down_is_503(self, _mock) -> None:
        response = self.client.get("/api/v1/map-layers/lst?year=2020")
        self.assertEqual(response.status_code, 503)

    def test_unknown_layer_is_rejected(self) -> None:
        response = self.client.get("/api/v1/map-layers/rain?year=2020")
        self.assertEqual(response.status_code, 422)

    def test_year_outside_range_is_rejected(self) -> None:
        response = self.client.get("/api/v1/map-layers/ndvi?year=1990")
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
