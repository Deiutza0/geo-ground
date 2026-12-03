import React, { useState } from "react";
import { ringToLatLngs, formatAreaM2 } from "../../utils/geo";

export default function EnterpriseAnalyticsPanel({ site, activeYear }) {
  const [exporting, setExporting] = useState(false);

  if (!site) {
    return (
      <div className="flex min-h-[380px] flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border-subtle p-6 text-center text-sm text-text-muted">
        <p className="font-medium text-text-primary">Enterprise Analytics</p>
        <p className="mt-1 text-xs">
          Select a monitored parcel to view multispectral telemetry, coordinate matrices, and export CSV reports.
        </p>
      </div>
    );
  }

  const polygonLatLngs = site.polygon ? ringToLatLngs(site.polygon) : [];
  const rawCoords = Array.isArray(site.polygon) ? site.polygon : [];

  const handleExportCSV = () => {
    setExporting(true);
    try {
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += `Site Name,${site.name}\n`;
      csvContent += `Region,${site.region || "N/A"}\n`;
      csvContent += `Focus Year,${activeYear}\n`;
      csvContent += `Status,${site.status || "N/A"}\n\n`;

      csvContent += "Vertex Index,Longitude,Latitude\n";
      rawCoords.forEach(([lon, lat], idx) => {
        csvContent += `${idx + 1},${lon},${lat}\n`;
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute(
        "download",
        `GeoGround_${site.name.replace(/\s+/g, "_")}_${activeYear}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("CSV Export Error:", err);
    } finally {
      setTimeout(() => setExporting(false), 500);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-5 rounded-xl border border-border-subtle bg-surface-card p-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-text-primary">
            Enterprise Geospatial Analytics — {site.name}
          </h2>
          <p className="text-xs text-text-muted">
            Focus Year: <span className="font-mono text-accent-amber">{activeYear}</span> • Region: {site.region || "Romania"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={exporting}
          className="rounded-lg border border-accent-amber bg-surface-elevated px-4 py-2 text-xs font-bold text-accent-amber shadow transition hover:bg-accent-amber hover:text-slate-950 active:scale-95 disabled:opacity-50"
        >
          {exporting ? "Preparing CSV..." : "Export CSV Report"}
        </button>
      </div>

      {/* Grid cu Telemetrie & Coordonate */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card Informații Tehnice */}
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Multispectral Telemetry Summary
          </h3>

          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
              <span className="text-text-muted">Total Surface Area:</span>
              <span className="font-mono font-medium text-text-primary">
                {formatAreaM2(site.area_m2)}
              </span>
            </div>
            <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
              <span className="text-text-muted">Signal Status:</span>
              <span
                className={`font-mono font-semibold ${
                  site.status === "amber" ? "text-amber-400" : "text-emerald-400"
                }`}
              >
                {site.status?.toUpperCase() || "STABLE"}
              </span>
            </div>
            <div className="flex justify-between border-b border-border-subtle/50 pb-1.5">
              <span className="text-text-muted">CRS Reference:</span>
              <span className="font-mono text-text-primary">EPSG:4326 (WGS 84)</span>
            </div>
            <div className="flex justify-between pb-1">
              <span className="text-text-muted">Boundary Vertices:</span>
              <span className="font-mono text-text-primary">
                {polygonLatLngs.length} Points
              </span>
            </div>
          </div>
        </div>

        {/* Tabel Coordonate */}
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
    </div>
  );
}