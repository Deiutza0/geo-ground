import { useEffect } from "react";
import { CircleMarker, Polygon, Polyline, useMap, useMapEvents } from "react-leaflet";

const DRAW_COLOR = "#38bdf8";

const SHAPE_STYLE = {
  color: DRAW_COLOR,
  fillColor: DRAW_COLOR,
  fillOpacity: 0.2,
  weight: 2,
  dashArray: "6 4",
};

const CORNER_STYLE = {
  color: "#ffffff",
  fillColor: DRAW_COLOR,
  fillOpacity: 1,
  weight: 2,
};

/**
 * Lets the user draw a site on the map: every click while `active` adds a corner.
 * Shows the shape drawn so far (a line for 1-2 corners, a polygon from 3 corners).
 */
export default function DrawSiteLayer({ active, points, onAddPoint }) {
  const map = useMap();

  useEffect(() => {
    if (!active) return;

    const container = map.getContainer();
    map.doubleClickZoom.disable();
    container.style.cursor = "crosshair";

    return () => {
      map.doubleClickZoom.enable();
      container.style.cursor = "";
    };
  }, [active, map]);

  useMapEvents({
    click: (event) => {
      if (active) {
        onAddPoint([event.latlng.lat, event.latlng.lng]);
      }
    },
  });

  if (points.length === 0) return null;

  return (
    <>
      {points.length >= 3 ? (
        <Polygon positions={points} pathOptions={SHAPE_STYLE} interactive={false} />
      ) : (
        <Polyline positions={points} pathOptions={SHAPE_STYLE} interactive={false} />
      )}
      {points.map((point, index) => (
        <CircleMarker
          key={`${point[0]}-${point[1]}-${index}`}
          center={point}
          radius={5}
          pathOptions={CORNER_STYLE}
          interactive={false}
        />
      ))}
    </>
  );
}
