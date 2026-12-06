from datetime import datetime, timezone
import math
from typing import Any
import ee

from app.integrations.gee.client import GEEClientError

VALID_ORBIT_PASSES = ("ASCENDING", "DESCENDING")
# 10^(dB/10) == exp(dB * ln(10) / 10); exp() keeps the VV/VH band names.
_DB_TO_LINEAR = math.log(10) / 10.0


def _linear_to_db(value: Any) -> float | None:
    """Convert a mean linear backscatter (power) back to dB; None for missing / non-positive values."""
    try:
        linear = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(linear) or linear <= 0.0:
        return None
    return 10.0 * math.log10(linear)


def get_sentinel1_sar_series(
    polygon_coords: list[list[list[float]]],
    start_date: str,
    end_date: str,
    orbit_pass: str = "DESCENDING",
) -> list[dict[str, Any]]:
    """
    Extracts the temporal SAR series from Sentinel-1 GRD for a given GeoJSON polygon in a given time interval.
    Why do we count VV and VH:
    - VV (Vertical-Vertical): sensitive to structures, buildings, utilities, asphalt/concrete.
    - VH (Vertical-Horizontal): sensitive to volume (vegetation density vs. land surface).
    Rising VV (values less than -14 dB, e.g., from -14 dB to -8 dB) indicates construction activity or presence of artificial structures.
    :param polygon_coords: the coordinates of the polygon in GeoJSON format [[[lon, lat], ...]]
    :param start_date: the start date 'YYYY-MM-DD'
    :param end_date: the end date 'YYYY-MM-DD'
    :param orbit_pass: the orbit pass ('ASCENDING' or 'DESCENDING')
    :return: the list of dictionaries sorted by date: [{"date": "2025-05-12", "sar_vv": -11.2, "sar_vh": -17.8}, ...]
    """
    orbit_pass = (orbit_pass or "").upper()
    if orbit_pass not in VALID_ORBIT_PASSES:
        raise ValueError(f"orbit_pass must be one of {VALID_ORBIT_PASSES}, got {orbit_pass!r}.")

    try:
        roi = ee.Geometry.Polygon(polygon_coords)

        collection = (
            ee.ImageCollection("COPERNICUS/S1_GRD")
            .filterBounds(roi)
            .filterDate(start_date, end_date)
            .filter(ee.Filter.eq("instrumentMode", "IW"))  # Interferometric Wide swath (standard above the land)
            .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VV"))
            .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VH"))
            .filter(ee.Filter.eq("orbitProperties_pass", orbit_pass))
            .select(["VV", "VH"])
        )

        def extract_mean_sar(image: ee.Image) -> ee.Feature:
            # S1_GRD values are in dB (logarithmic): averaging dB directly biases the mean low,
            # so the spatial mean is computed in linear power and converted back to dB afterwards.
            linear = image.multiply(_DB_TO_LINEAR).exp()
            stats = linear.reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=roi,
                scale=10, # 10 metres/pixel resolution
                maxPixels=1e8,
            )
            return ee.Feature(
                None,
                {
                    "timestamp": image.get("system:time_start"),
                    "vv": stats.get("VV"),
                    "vh": stats.get("VH"),
                },
            )

        features_info = collection.map(extract_mean_sar).getInfo()
    except Exception as exc:
        raise GEEClientError(f"Error at processing Sentinel-1 SAR: {exc}") from exc

    results: list[dict[str, Any]] = []
    for feat in features_info.get("features", []):
        props = feat.get("properties", {})
        vv_val = props.get("vv")
        vh_val = props.get("vh")
        ts_ms = props.get("timestamp")

        if ts_ms is None:
            continue
        vv_db = _linear_to_db(vv_val)
        vh_db = _linear_to_db(vh_val)
        if vv_db is None or vh_db is None:
            continue

        date_str = datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc).strftime("%Y-%m-%d")
        results.append(
            {
                "date": date_str,
                "sar_vv": round(vv_db, 2),
                "sar_vh": round(vh_db, 2),
            }
        )

    results.sort(key=lambda item: item["date"])
    # Adjacent GRD slices of the same pass can both cover the polygon: keep one value per day.
    deduped: dict[str, dict[str, Any]] = {}
    for item in results:
        deduped[item["date"]] = item
    return list(deduped.values())