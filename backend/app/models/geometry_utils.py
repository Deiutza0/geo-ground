from typing import Any
from geoalchemy2.elements import WKTElement
from geoalchemy2.shape import to_shape
from shapely.geometry import mapping, shape

def geojson_polygon_to_wkt_element(geojson: dict[str, Any], srid: int = 4326) -> WKTElement:
    """Convert a validated GeoJSON Polygon (or Feature) dict into a GeoAlchemy2 WKTElement."""
    if not isinstance(geojson, dict):
        raise ValueError("GeoJSON boundary must be an object.")
    geom_dict = geojson.get("geometry") if geojson.get("type") == "Feature" else geojson
    if not isinstance(geom_dict, dict) or geom_dict.get("type") != "Polygon":
        geom_type = geom_dict.get("type") if isinstance(geom_dict, dict) else None
        raise ValueError(f"Expected GeoJSON Polygon, got {geom_type}")

    try:
        shapely_geom = shape(geom_dict)
    except Exception as exc:  # malformed coordinates (wrong nesting, non-numeric values, ...)
        raise ValueError(f"Malformed GeoJSON Polygon coordinates: {exc}") from exc
    if shapely_geom.is_empty or not shapely_geom.is_valid:
        raise ValueError("Invalid polygon topology cannot be converted to WKT.")

    return WKTElement(shapely_geom.wkt, srid=srid)

def wkb_element_to_geojson(wkb_element: Any) -> dict[str, Any]:
    """Convert a PostGIS WKBElement returned by SQLAlchemy back into a GeoJSON Polygon dict."""
    if wkb_element is None:
        raise ValueError("Missing geometry: cannot convert an empty boundary to GeoJSON.")
    shapely_geom = to_shape(wkb_element)
    return mapping(shapely_geom)