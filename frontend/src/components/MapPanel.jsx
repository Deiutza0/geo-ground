import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayerGroup,
  LayersControl,
  MapContainer,
  Polygon,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { fetchMapLayer } from "../api/endpoints";
import DrawSiteLayer from "./map/DrawSiteLayer";
import NewSiteForm from "./map/NewSiteForm";
import { ringToLatLngs } from "../utils/geo";

const DEFAULT_CENTER = [45.9432, 24.9668];
const DEFAULT_ZOOM = 7;

const BASE_LAYERS = [
  {
    name: "Streets",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  {
    name: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    maxZoom: 19,
  },
  {
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    maxZoom: 17,
  },
];

const SITE_COLORS = {
  green: "#16a34a",
  amber: "#eab308",
};

const SATELLITE_LAYERS = [
  { id: "ndvi", name: "Vegetation (NDVI)" },
  { id: "sar", name: "Radar (SAR)" },
  { id: "lst", name: "Surface heat (LST)" },
];

const SATELLITE_OPACITY = 0.7;
const SATELLITE_Z_INDEX = 100;
const SLIDER_WAIT_MS = 400;

function OverlayWatcher({ onToggle }) {
  useMapEvents({
    overlayadd: (event) => onToggle(event.name, true),
    overlayremove: (event) => onToggle(event.name, false),
  });
  return null;
}

function SatelliteLegendRow({ layer, data }) {
  if (!data || data.status === "loading") {
    return <p className="map-legend-note">{layer.name}: loading…</p>;
  }

  if (data.status === "error") {
    return (
      <p className="map-legend-note">
        {layer.name}: {data.error}
      </p>
    );
  }

  const { legend, sensor, year } = data.result;
  const unit = legend.unit ? ` ${legend.unit}` : "";

  return (
    <div className="map-legend-scale">
      <p className="map-legend-scale-title">
        {legend.label} · {sensor} {year}
      </p>
      <span
        className="map-legend-gradient"
        style={{ backgroundImage: `linear-gradient(to right, ${legend.palette.join(", ")})` }}
      />
      <p className="map-legend-scale-values">
        <span>
          {legend.min}
          {unit}
        </span>
        <span>
          {legend.max}
          {unit}
        </span>
      </p>
    </div>
  );
}

export function MapController({
  containerRef,
  selectedPositions,
  allPositions,
  recenterSignal,
}) {
  const map = useMap();

  useEffect(() => {
    const el = containerRef?.current;
    if (!el) return;

    const syncSize = () => map.invalidateSize();
    syncSize();
    const t1 = setTimeout(syncSize, 150);
    const t2 = setTimeout(syncSize, 400);

    const observer = new ResizeObserver(syncSize);
    observer.observe(el);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      observer.disconnect();
    };
  }, [containerRef, map]);

  useEffect(() => {
    map.invalidateSize();
    if (selectedPositions && selectedPositions.length >= 3) {
      map.fitBounds(selectedPositions, { padding: [40, 40], maxZoom: 13 });
    } else if (allPositions && allPositions.length >= 3) {
      map.fitBounds(allPositions, { padding: [40, 40], maxZoom: 12 });
    } else {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    }
  }, [selectedPositions, allPositions, recenterSignal, map]);

  return null;
}

export default function MapPanel({
  sites = [],
  selectedSiteId,
  onSelectSite,
  recenterSignal = 0,
  onRecenter,
  activeYear,
  onSiteCreated,
}) {
  const containerRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [drawPoints, setDrawPoints] = useState([]);
  const [formOpen, setFormOpen] = useState(false);

  const startDrawing = () => {
    setDrawPoints([]);
    setFormOpen(false);
    setDrawing(true);
  };

  const stopDrawing = () => {
    setDrawing(false);
    setFormOpen(false);
    setDrawPoints([]);
  };

  const finishDrawing = () => {
    setDrawing(false);
    setFormOpen(true);
  };

  const handleSiteSaved = (site) => {
    stopDrawing();
    onSiteCreated?.(site);
  };
  const [activeLayerIds, setActiveLayerIds] = useState([]);
  const [layerData, setLayerData] = useState({});

  const toggleOverlay = (name, isOn) => {
    const layer = SATELLITE_LAYERS.find((item) => item.name === name);
    if (!layer) return;

    setActiveLayerIds((previous) =>
      isOn ? [...previous, layer.id] : previous.filter((id) => id !== layer.id),
    );
  };

  useEffect(() => {
    if (!activeYear || activeLayerIds.length === 0) return;

    let cancelled = false;

    const timer = setTimeout(() => {
      activeLayerIds.forEach((layerId) => {
        setLayerData((previous) => ({
          ...previous,
          [layerId]: { ...previous[layerId], status: "loading" },
        }));

        fetchMapLayer(layerId, activeYear)
          .then((result) => {
            if (cancelled) return;
            setLayerData((previous) => ({ ...previous, [layerId]: { status: "ready", result } }));
          })
          .catch((err) => {
            if (cancelled) return;
            setLayerData((previous) => ({
              ...previous,
              [layerId]: { status: "error", error: err.message },
            }));
          });
      });
    }, SLIDER_WAIT_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeLayerIds, activeYear]);

  const parsedSites = useMemo(() => {
    if (!Array.isArray(sites)) return [];
    return sites
      .map((site) => ({
        ...site,
        latLngs: site?.polygon ? ringToLatLngs(site.polygon) : [],
      }))
      .filter((site) => site.latLngs && site.latLngs.length >= 3);
  }, [sites]);

  const selectedSite =
    parsedSites.find((site) => site.id === selectedSiteId) || parsedSites[0] || null;

  const allPoints = useMemo(() => {
    return parsedSites.flatMap((site) => site.latLngs);
  }, [parsedSites]);

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={containerRef}
        className="relative h-[400px] w-full overflow-hidden rounded-lg border border-border-subtle bg-slate-900"
      >
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <MapController
            containerRef={containerRef}
            selectedPositions={selectedSite?.latLngs}
            allPositions={allPoints}
            recenterSignal={recenterSignal}
          />
          <OverlayWatcher onToggle={toggleOverlay} />
          <DrawSiteLayer
            active={drawing}
            points={drawPoints}
            onAddPoint={(point) => setDrawPoints((previous) => [...previous, point])}
          />

          <LayersControl position="topright">
            {BASE_LAYERS.map((layer, index) => (
              <LayersControl.BaseLayer key={layer.name} name={layer.name} checked={index === 0}>
                <TileLayer url={layer.url} attribution={layer.attribution} maxZoom={layer.maxZoom} />
              </LayersControl.BaseLayer>
            ))}

            {SATELLITE_LAYERS.map((layer) => {
              const tileUrl = layerData[layer.id]?.result?.tile_url;

              return (
                <LayersControl.Overlay key={layer.id} name={layer.name}>
                  <LayerGroup>
                    {tileUrl && (
                      <TileLayer
                        key={tileUrl}
                        url={tileUrl}
                        opacity={SATELLITE_OPACITY}
                        zIndex={SATELLITE_Z_INDEX}
                        attribution="Satellite layers &copy; Google Earth Engine, Copernicus, USGS"
                      />
                    )}
                  </LayerGroup>
                </LayersControl.Overlay>
              );
            })}

            <LayersControl.Overlay name="Monitored sites" checked>
              <LayerGroup>
                {parsedSites.map((site) => {
                  const isAmber = site.status === "amber";
                  const isSelected = site.id === selectedSite?.id;

                  return (
                    <Polygon
                      key={site.id}
                      positions={site.latLngs}
                      pathOptions={{
                        color: isAmber ? SITE_COLORS.amber : SITE_COLORS.green,
                        fillColor: isAmber ? SITE_COLORS.amber : SITE_COLORS.green,
                        fillOpacity: isSelected ? 0.35 : 0.18,
                        weight: isSelected ? 3 : 2,
                      }}
                      eventHandlers={{
                        click: () => {
                          if (!drawing) onSelectSite?.(site.id);
                        },
                      }}
                    >
                      <Popup>
                        <div className="text-slate-900">
                          <p className="font-semibold">{site.name}</p>
                          <p className="text-xs">Status: {site.status || "green"}</p>
                        </div>
                      </Popup>
                    </Polygon>
                  );
                })}
              </LayerGroup>
            </LayersControl.Overlay>
          </LayersControl>
        </MapContainer>

        <div className="map-draw-bar">
          {!drawing && !formOpen && (
            <button type="button" className="map-tool-button map-tool-button-primary" onClick={startDrawing}>
              Draw a site
            </button>
          )}

          {drawing && (
            <>
              <span className="map-draw-hint">
                Click on the map to add corners · {drawPoints.length} added
              </span>
              <button
                type="button"
                className="map-tool-button"
                onClick={() => setDrawPoints((previous) => previous.slice(0, -1))}
                disabled={drawPoints.length === 0}
              >
                Undo
              </button>
              <button type="button" className="map-tool-button" onClick={stopDrawing}>
                Cancel
              </button>
              <button
                type="button"
                className="map-tool-button map-tool-button-primary"
                onClick={finishDrawing}
                disabled={drawPoints.length < 3}
              >
                Finish
              </button>
            </>
          )}
        </div>

        {formOpen && <NewSiteForm points={drawPoints} onSaved={handleSiteSaved} onCancel={stopDrawing} />}

        <div className="map-legend">
          <p className="map-legend-title">Site status</p>
          <p className="map-legend-row">
            <span className="map-legend-swatch" style={{ backgroundColor: SITE_COLORS.green }} />
            Stable
          </p>
          <p className="map-legend-row">
            <span className="map-legend-swatch" style={{ backgroundColor: SITE_COLORS.amber }} />
            Change detected
          </p>
          {SATELLITE_LAYERS.filter((layer) => activeLayerIds.includes(layer.id)).map((layer) => (
            <SatelliteLegendRow key={layer.id} layer={layer} data={layerData[layer.id]} />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => onRecenter?.()}
          title="Recenter map on selected site"
          className="rounded-lg border-2 border-accent-amber bg-surface-elevated px-5 py-2.5 text-sm font-bold text-accent-amber shadow-md transition hover:bg-accent-amber hover:text-slate-950 active:scale-95"
        >
          Recenter Map
        </button>
      </div>
    </div>
  );
}