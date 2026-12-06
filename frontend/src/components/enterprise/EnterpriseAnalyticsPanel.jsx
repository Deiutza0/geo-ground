import React, { useCallback, useEffect, useState } from "react";
import { ringToLatLngs, formatAreaM2 } from "../../utils/geo";
import { fetchLandRegistry } from "../../api/enterpriseApi.js";
import ChartsTab from "./ChartsTab.jsx";
import ChangeDetectionTab from "./ChangeDetectionTab.jsx";
import NdviSarWorkflowTab from "./NdviSarWorkflowTab.jsx";
import MonitoringTab from "./MonitoringTab.jsx";
import AIIntelligenceTab from "./AIIntelligenceTab.jsx";
import LandPermitTab from "./LandPermitTab.jsx";
import AuthorityChannelTab from "./AuthorityChannelTab.jsx";
import TeamTab from "./TeamTab.jsx";
import ExportTab from "./ExportTab.jsx";
import MapPanel from "../MapPanel";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "charts", label: "Telemetry" },
  { id: "change", label: "Change Detection" },
  { id: "workflow", label: "NDVI / SAR Workflow" },
  { id: "monitoring", label: "Monitoring & Alerts" },
  { id: "ai", label: "AI Intelligence" },
  { id: "land", label: "Land & Permit" },
  { id: "authorities", label: "Authorities" },
  { id: "team", label: "Team" },
  { id: "export", label: "Export" },
];

export default function EnterpriseAnalyticsPanel({
  site,
  activeYear,
  sites = [],
  selectedSiteId,
  onSelectSite,
  recenterSignal = 0,
  onRecenter,
  onSiteCreated,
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

  // Aceeași hartă ca la Executive (straturi, satelit, desenare parcelă), mereu vizibilă.
  const mapView = (
    <MapPanel
      sites={sites}
      activeYear={activeYear}
      selectedSiteId={selectedSiteId ?? site?.id}
      onSelectSite={onSelectSite}
      recenterSignal={recenterSignal}
      onRecenter={onRecenter}
      onSiteCreated={onSiteCreated}
    />
  );

  if (!site) {
    return (
      <div className="flex flex-1 flex-col gap-5 rounded-xl border border-border-subtle bg-surface-card p-5">
        {mapView}
        <div className="flex min-h-[200px] flex-col items-center justify-center rounded-lg border border-dashed border-border-subtle p-6 text-center text-sm text-text-muted">
          <p className="font-medium text-text-primary">Enterprise Analytics</p>
          <p className="mt-1 text-xs">
            Select a monitored parcel to view telemetry, change detection, land ownership, permit feasibility and reports.
          </p>
        </div>
      </div>
    );
  }

  const polygonLatLngs = site.polygon ? ringToLatLngs(site.polygon) : [];
  const rawCoords = Array.isArray(site.polygon) ? site.polygon : [];
  const siteList = Array.isArray(sites) && sites.length > 0 ? sites : [site];

  function contactAuthority(id) {
    setPresetAuthority(id);
    setTab("authorities");
  }

  return (
    <div className="flex flex-1 flex-col gap-5 rounded-xl border border-border-subtle bg-surface-card p-5">
      {mapView}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-text-primary">
            Enterprise Geospatial Analytics — {site.name}
          </h2>
          <p className="text-xs text-text-muted">
            Focus Year: <span className="font-mono text-accent-amber">{activeYear}</span> • Region:{" "}
            {site.region || "Romania"}
          </p>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1 rounded-lg border border-border-subtle bg-surface-base p-1 text-xs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              tab === t.id
                ? "bg-accent-amber text-slate-950"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Multispectral Telemetry Summary
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
                <span className="text-text-muted">Total Surface Area:</span>
                <span className="font-mono font-medium text-text-primary">{formatAreaM2(site.area_m2)}</span>
              </div>
              <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
                <span className="text-text-muted">Signal Status:</span>
                <span className={`font-mono font-semibold ${site.status === "amber" ? "text-amber-400" : "text-emerald-400"}`}>
                  {site.status?.toUpperCase() || "STABLE"}
                </span>
              </div>
              <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
                <span className="text-text-muted">Ownership:</span>
                <span className="font-mono text-text-primary">
                  {registryLoading ? "..." : registry?.ownership?.type || "unknown"}
                </span>
              </div>
              <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
                <span className="text-text-muted">Permit feasibility:</span>
                <span className="font-mono text-text-primary">
                  {registryLoading ? "..." : registry?.permit?.status || "n/a"}
                </span>
              </div>
              <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
                <span className="text-text-muted">CRS Reference:</span>
                <span className="font-mono text-text-primary">EPSG:4326 (WGS 84)</span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-text-muted">Boundary Vertices:</span>
                <span className="font-mono text-text-primary">{polygonLatLngs.length} Points</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Boundary Coordinate Matrix
            </h3>
            <div className="max-h-[160px] overflow-y-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="sticky top-0 border-b border-border-subtle bg-surface-elevated text-text-muted">
                  <tr>
                    <th className="py-1">Vertex</th>
                    <th className="py-1">Longitude</th>
                    <th className="py-1">Latitude</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/30 text-text-secondary">
                  {rawCoords.map(([lon, lat], idx) => (
                    <tr key={idx} className="hover:bg-surface-base/50">
                      <td className="py-1 font-semibold text-text-muted">#{idx + 1}</td>
                      <td className="py-1 text-slate-300">{Number(lon).toFixed(5)}</td>
                      <td className="py-1 text-slate-300">{Number(lat).toFixed(5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "charts" && <ChartsTab site={site} activeYear={activeYear} />}
      {tab === "change" && <ChangeDetectionTab site={site} activeYear={activeYear} />}
      {tab === "workflow" && <NdviSarWorkflowTab site={site} activeYear={activeYear} />}
      {tab === "monitoring" && <MonitoringTab site={site} sites={siteList} onSelectSite={onSelectSite} />}
      {tab === "ai" && <AIIntelligenceTab site={site} activeYear={activeYear} registry={registry} />}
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