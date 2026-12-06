from datetime import date
from typing import Any

from app.integrations.gee.validator import validate_romania_polygon
from app.integrations.gee.sentinel2 import get_sentinel2_ndvi_series
from app.integrations.gee.sentinel1 import get_sentinel1_sar_series
from app.integrations.gee.landsat import get_landsat_historical_series

def fetch_full_site_telemetry(
    polygon_coords: list[list[list[float]]],
    recent_start_date: str,
    recent_end_date: str,
    historical_start_year: int = 2000,
    historical_end_year: int = 2026,
    include_historical: bool = True,
) -> dict[str, Any]:
    """
    Unique facade for complete site telemetry extraction for a Romania polygon:
    1. Validates the geometry and calculates the surface (km^2 / hectares).
    2. Extracts the recent Sentinel-2 NDVI optical series (resolution 10m).
    3. Extracts the recent Sentinel-1 SAR radar VV/VH series (resolution 10m).
    4. Optionally, extracts the historical archive Landsat 7/8/9 (2000 - present: NDVI + LST C)
    :param polygon_coords: the coordinates of the polygon in GeoJSON format [[[lon, lat], ...]]
    :param recent_start_date: the start date 'YYYY-MM-DD'
    :param recent_end_date: the end date 'YYYY-MM-DD'
    :param historical_start_year: the start year (must be >= 2000)
    :param historical_end_year: the end year (ex: 2026)
    :param include_historical: the historical data to include
    :return: a unified dictionary ready to be saved in PostgreSQL/PostGIS or sent to the alerting engine.
    """
    if date.fromisoformat(recent_start_date) >= date.fromisoformat(recent_end_date):
        raise ValueError("recent_start_date must be earlier than recent_end_date.")

    geometry_metrics = validate_romania_polygon(polygon_coords)

    optical_series = get_sentinel2_ndvi_series(
        polygon_coords=polygon_coords,
        start_date=recent_start_date,
        end_date=recent_end_date,
    )

    radar_series = get_sentinel1_sar_series(
        polygon_coords=polygon_coords,
        start_date=recent_start_date,
        end_date=recent_end_date,
    )

    historical_series: list[dict[str, Any]] = []
    if include_historical:
        historical_series = get_landsat_historical_series(
            polygon_coords=polygon_coords,
            start_year=historical_start_year,
            end_year=historical_end_year,
        )

    return {
        "geometry": geometry_metrics,
        "optical_sentinel2": optical_series,
        "radar_sentinel1": radar_series,
        "historical_landsat": historical_series,
    }

SENSOR_LANDSAT = "LANDSAT"
SENSOR_SENTINEL2 = "SENTINEL-2"
SENSOR_SENTINEL1 = "SENTINEL-1"


def bundle_to_snapshot_rows(bundle: dict[str, Any]) -> list[dict[str, Any]]:
    """
    Turns the result of fetch_full_site_telemetry into rows for the satellite_snapshots table.
    Earth Engine returns {"date", "ndvi"}, {"date", "sar_vv", "sar_vh"} and {"year", "ndvi", "lst_celsius"};
    the table needs sensor, observation_date, ndvi_mean, sar_vv_db, sar_vh_db and lst_celsius.
    Two images from the same satellite on the same day are kept once (the later one wins),
    because the table allows only one row per site, sensor and day.
    :param bundle: the dictionary returned by fetch_full_site_telemetry
    :return: the list of rows, one per sensor and day
    """
    rows: dict[tuple[str, date], dict[str, Any]] = {}

    def add(row: dict[str, Any]) -> None:
        rows[(row["sensor"], row["observation_date"])] = row

    for item in bundle.get("historical_landsat") or []:
        add({
            "sensor": SENSOR_LANDSAT,
            "observation_date": date(int(item["year"]), 7, 15),
            "ndvi_mean": item.get("ndvi"),
            "lst_celsius": item.get("lst_celsius"),
            "raw_payload": item,
        })

    for item in bundle.get("optical_sentinel2") or []:
        add({
            "sensor": SENSOR_SENTINEL2,
            "observation_date": date.fromisoformat(item["date"]),
            "ndvi_mean": item.get("ndvi"),
            "raw_payload": item,
        })

    for item in bundle.get("radar_sentinel1") or []:
        add({
            "sensor": SENSOR_SENTINEL1,
            "observation_date": date.fromisoformat(item["date"]),
            "sar_vv_db": item.get("sar_vv"),
            "sar_vh_db": item.get("sar_vh"),
            "raw_payload": item,
        })

    return sorted(rows.values(), key=lambda row: row["observation_date"])
