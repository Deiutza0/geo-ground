import { useCallback, useEffect, useState } from "react";
import { ringToLatLngs, formatAreaM2 } from "../../utils/geo";
import { fetchLandRegistry } from "../../api/enterpriseApi.js";
import ChartsTab from "./ChartsTab.jsx";
import EnterpriseMap from "./EnterpriseMap.jsx";
import LandPermitTab from "./LandPermitTab.jsx";
import AuthorityChannelTab from "./AuthorityChannelTab.jsx";
import TeamTab from "./TeamTab.jsx";
import ExportTab from "./ExportTab.jsx";
import MapPanel from "../MapPanel";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "map", label: "Map" },
  { id: "charts", label: "Charts" },
  { id: "land", label: "Land & Permit" },
  { id: "authorities", label: "Authorities" },
  { id: "team", label: "Team" },
  { id: "export", label: "Export" },
];

// Props noi (opționale): `sites` și `onSelectSite` pentru harta cu toate parcelele.
export default function EnterpriseAnalyticsPanel({
  site,
  activeYear,
  sites = [],
  selectedSiteId,
  onSelectSite,
  recenterSignal = 0,
  onRecenter,
  insights = null,
}) {
  const [tab, setTab] = useState("overview");
  const [presetAuthority, setPresetAuthority] = useState(null);
  const [reg, setReg] = useState({ siteId: null, data: null });
  const clearPreset = useCallback(() => setPresetAuthority(null), []);

  const siteId = site?.id;
  const registryLoading = Boolean(siteId) && reg.siteId !== siteId;
  const registry = reg.siteId === siteId ? reg.data : null;

  useEffect(() => {
    if (!site) return;
    let alive = true;
    fetchLandRegistry(site).then((data) => {
      if (alive) setReg({ siteId: site.id, data });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- doar la schimbarea parcelei
  }, [siteId]);

  if (!site) {
    return (
      <div className="gg-card gg-empty">
        <p className="gg-card__title">Enterprise analytics</p>
        <p className="gg-muted">
          Select a monitored parcel to view telemetry, land ownership, permit feasibility and reports.
        </p>
      </div>
    );
  }

  const polygonLatLngs = site.polygon ? ringToLatLngs(site.polygon) : [];
  const rawCoords = Array.isArray(site.polygon) ? site.polygon : [];
  const mapSites = Array.isArray(sites) && sites.length > 0 ? sites : [site];

  function contactAuthority(id) {
    setPresetAuthority(id);
    setTab("authorities");
  }

  return (
    <div className="gg-stack">
      <MapPanel
        sites={mapSites}
        activeYear={activeYear}
        selectedSiteId={selectedSiteId ?? site.id}
        onSelectSite={onSelectSite}
        recenterSignal={recenterSignal}
        onRecenter={onRecenter}
      />
      {insights}
      <div className="gg-card gg-enterprise-head">
        <div>
          <p className="gg-label">Enterprise analytics</p>
          <h2 className="gg-enterprise-head__title">{site.name}</h2>
          <p className="gg-muted">
            Focus year {activeYear} · {site.region || "Romania"}
          </p>
        </div>
      </div>

      <div role="tablist" className="gg-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className="gg-tab"
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="gg-grid-2">
          <div className="gg-card">
            <h3 className="gg-card__title">Telemetry summary</h3>
            <div className="gg-rows">
              <div className="gg-row"><span>Total surface area</span><span>{formatAreaM2(site.area_m2)}</span></div>
              <div className="gg-row">
                <span>Signal status</span>
                <span className={`gg-chip ${site.status === "amber" ? "gg-chip--amber" : "gg-chip--green"}`}>
                  {site.status?.toUpperCase() || "STABLE"}
                </span>
              </div>
              <div className="gg-row"><span>Ownership</span><span>{registryLoading ? "…" : registry?.ownership?.type || "unknown"}</span></div>
              <div className="gg-row"><span>Permit feasibility</span><span>{registryLoading ? "…" : registry?.permit?.status || "n/a"}</span></div>
              <div className="gg-row"><span>CRS reference</span><span>EPSG:4326 (WGS 84)</span></div>
              <div className="gg-row"><span>Boundary vertices</span><span>{polygonLatLngs.length} points</span></div>
            </div>
          </div>

          <div className="gg-card">
            <h3 className="gg-card__title">Boundary coordinates</h3>
            <div className="gg-table-scroll">
              <table className="gg-table">
                <thead>
                  <tr>
                    <th>Vertex</th>
                    <th>Longitude</th>
                    <th>Latitude</th>
                  </tr>
                </thead>
                <tbody>
                  {rawCoords.map(([lon, lat], idx) => (
                    <tr key={idx}>
                      <td>#{idx + 1}</td>
                      <td>{Number(lon).toFixed(5)}</td>
                      <td>{Number(lat).toFixed(5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "map" && (
        <EnterpriseMap sites={mapSites} selectedSiteId={site.id} onSelectSite={onSelectSite} />
      )}
      {tab === "charts" && <ChartsTab site={site} activeYear={activeYear} />}
      {tab === "land" && (
        <LandPermitTab registry={registry} loading={registryLoading} onContactAuthority={contactAuthority} />
      )}
      {tab === "authorities" && (
        <AuthorityChannelTab site={site} presetAuthority={presetAuthority} onPresetUsed={clearPreset} />
      )}
      {tab === "team" && <TeamTab />}
      {tab === "export" && <ExportTab site={site} activeYear={activeYear} registry={registry} />}
    </div>
  );
}