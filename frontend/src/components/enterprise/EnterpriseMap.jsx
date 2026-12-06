import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Polygon, Popup, LayersControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MapController } from "../MapPanel.jsx";
import MapScrollGuard from "../map/MapScrollGuard.jsx";
import { ringToLatLngs } from "../../utils/geo";
import { fetchLandRegistry } from "../../api/enterpriseApi.js";

const OWNERSHIP_COLOR = {
  private: "#38bdf8",
  state: "#ef4444",
  municipal: "#eab308",
  unknown: "#94a3b8",
};

const OWNERSHIP_LABEL = {
  private: "Private",
  state: "State",
  municipal: "Municipal",
  unknown: "Unverified",
};

export default function EnterpriseMap({ sites, selectedSiteId, onSelectSite }) {
  const containerRef = useRef(null);
  const [colorBy, setColorBy] = useState("ownership"); // "ownership" | "signal"
  const [ownershipFilter, setOwnershipFilter] = useState("all");
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [registries, setRegistries] = useState({});

  const siteKey = sites.map((s) => s.id).join("|");

  useEffect(() => {
    let alive = true;
    Promise.all(sites.map((s) => fetchLandRegistry(s).then((r) => [s.id, r]))).then((pairs) => {
      if (alive) setRegistries(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reîncărcăm doar când se schimbă lista de site-uri
  }, [siteKey]);

  const visible = useMemo(() => {
    return sites
      .map((s) => ({
        ...s,
        latLngs: s.polygon ? ringToLatLngs(s.polygon) : [],
        ownership: registries[s.id]?.ownership?.type || "unknown",
      }))
      .filter((s) => s.latLngs.length >= 3)
      .filter((s) => ownershipFilter === "all" || s.ownership === ownershipFilter)
      .filter((s) => !onlyAlerts || s.status === "amber");
  }, [sites, registries, ownershipFilter, onlyAlerts]);

  const selected = visible.find((s) => s.id === selectedSiteId) || null;
  const allPoints = useMemo(() => visible.flatMap((s) => s.latLngs), [visible]);

  function colorFor(site) {
    if (colorBy === "signal") return site.status === "amber" ? "#eab308" : "#16a34a";
    return OWNERSHIP_COLOR[site.ownership];
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs text-text-secondary">
        <label className="flex items-center gap-1.5">
          Color by
          <select
            value={colorBy}
            onChange={(e) => setColorBy(e.target.value)}
            className="rounded border border-border-subtle bg-surface-base px-1.5 py-1 text-text-primary"
          >
            <option value="ownership">Ownership</option>
            <option value="signal">Signal status</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          Ownership
          <select
            value={ownershipFilter}
            onChange={(e) => setOwnershipFilter(e.target.value)}
            className="rounded border border-border-subtle bg-surface-base px-1.5 py-1 text-text-primary"
          >
            <option value="all">All</option>
            <option value="private">Private</option>
            <option value="state">State</option>
            <option value="municipal">Municipal</option>
            <option value="unknown">Unverified</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={onlyAlerts}
            onChange={(e) => setOnlyAlerts(e.target.checked)}
            className="accent-amber-500"
          />
          Only parcels with alerts
        </label>
        <span className="ml-auto font-mono text-[11px] text-text-muted">
          {visible.length}/{sites.length} parcels
        </span>
      </div>

      <div
        ref={containerRef}
        className="gg-map"
      >
        <MapContainer
          center={[45.9432, 24.9668]}
          zoom={7}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={false}
        >
          <MapScrollGuard />
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Street map">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                className="gg-basemap"
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Satellite">
              <TileLayer
                attribution="Tiles &copy; Esri"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              />
            </LayersControl.BaseLayer>
          </LayersControl>

          <MapController
            containerRef={containerRef}
            selectedPositions={selected?.latLngs}
            allPositions={allPoints}
            recenterSignal={recenter}
          />

          {visible.map((site) => {
            const color = colorFor(site);
            const isSelected = site.id === selectedSiteId;
            return (
              <Polygon
                key={site.id}
                positions={site.latLngs}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: isSelected ? 0.4 : 0.2,
                  weight: isSelected ? 3 : 2,
                }}
                eventHandlers={{ click: () => onSelectSite?.(site.id) }}
              >
                <Popup>
                  <div className="text-slate-900">
                    <p className="font-semibold">{site.name}</p>
                    <p className="text-xs">Ownership: {OWNERSHIP_LABEL[site.ownership]}</p>
                    <p className="text-xs">Signal: {site.status}</p>
                  </div>
                </Popup>
              </Polygon>
            );
          })}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-3 text-[11px] text-text-muted">
          {colorBy === "ownership"
            ? Object.entries(OWNERSHIP_LABEL).map(([k, label]) => (
                <span key={k} className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: OWNERSHIP_COLOR[k] }} />
                  {label}
                </span>
              ))
            : (
              <>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-yellow-500" />Alert</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-green-600" />Stable</span>
              </>
            )}
        </div>
        <button
          type="button"
          onClick={() => setRecenter((n) => n + 1)}
          className="rounded-lg border-2 border-accent-amber bg-surface-elevated px-5 py-2 text-sm font-bold text-accent-amber shadow-md transition hover:bg-accent-amber hover:text-slate-950 active:scale-95"
        >
          Recenter Map
        </button>
      </div>
    </div>
  );
}
