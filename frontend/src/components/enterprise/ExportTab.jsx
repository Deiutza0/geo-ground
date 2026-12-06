import { useState } from "react";
import { fetchSiteTimeline } from "../../api/endpoints.js";

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const safe = (s) => s.replace(/[^\w-]+/g, "_");

export default function ExportTab({ site, activeYear, registry }) {
  const [busy, setBusy] = useState("");

  async function exportCsv() {
    setBusy("csv");
    try {
      const { data } = await fetchSiteTimeline(site.id);
      const lines = [
        `Site,${esc(site.name)}`,
        `Region,${esc(site.region)}`,
        `Focus year,${activeYear}`,
        `Status,${esc(site.status)}`,
        `Ownership,${esc(registry?.ownership?.type)}`,
        `Cadastral no.,${esc(registry?.cadastral_number)}`,
        `Permit feasibility,${esc(registry?.permit?.status)}`,
        "",
        "Vertex,Longitude,Latitude",
        ...(site.polygon || []).map(([lon, lat], i) => `${i + 1},${lon},${lat}`),
        "",
        "Year,Date,Sensor,NDVI,SAR VV (dB),LST (C)",
        ...data.map((p) => `${p.year},${p.observation_date},${p.sensor},${p.ndvi},${p.sar_db},${p.lst_c}`),
      ];
      download(`GeoGround_${safe(site.name)}_${activeYear}.csv`, lines.join("\n"), "text/csv;charset=utf-8");
    } finally {
      setBusy("");
    }
  }

  function exportGeoJson() {
    const geo = {
      type: "Feature",
      properties: { id: site.id, name: site.name, status: site.status, land_registry: registry || null },
      geometry: { type: "Polygon", coordinates: [site.polygon || []] },
    };
    download(`GeoGround_${safe(site.name)}.geojson`, JSON.stringify(geo, null, 2), "application/geo+json");
  }

  function printReport() {
    const w = window.open("", "_blank");
    if (!w) return;
    const rows = (registry?.permit?.requirements || [])
      .map((r) => `<li>${r.met ? "✓" : "✕"} ${r.label}</li>`)
      .join("");
    w.document.write(`<!doctype html><title>GeoGround report</title>
      <body style="font-family:system-ui;max-width:720px;margin:2rem auto;color:#0f172a">
      <h1>GeoGround – ${site.name}</h1>
      <p>Region: ${site.region || "—"} • Focus year: ${activeYear} • Signal: ${site.status}</p>
      <h2>Land &amp; ownership</h2>
      <p>Ownership: ${registry?.ownership?.type || "unknown"} (${registry?.ownership?.holder || "—"})<br>
      Cadastral no.: ${registry?.cadastral_number || "—"}<br>Zoning: ${registry?.zoning?.plan || "—"}</p>
      <h2>Building permit feasibility: ${registry?.permit?.status || "n/a"} (${registry?.permit?.score ?? "—"}%)</h2>
      <ul>${rows}</ul>
      <p style="font-size:12px;color:#64748b">${registry?.disclaimer || ""}</p>
      <script>window.onload=()=>window.print()</script></body>`);
    w.document.close();
  }

  const btn =
    "rounded-lg border border-accent-amber bg-surface-elevated px-4 py-2 text-xs font-bold text-accent-amber shadow transition hover:bg-accent-amber hover:text-slate-950 active:scale-95 disabled:opacity-50";

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {[
        { t: "CSV report", d: "Parcel data, boundary vertices, full satellite timeline and land registry summary.", a: exportCsv, l: busy === "csv" ? "Preparing..." : "Download CSV" },
        { t: "GeoJSON", d: "Parcel polygon with land registry properties, ready for GIS tools.", a: exportGeoJson, l: "Download GeoJSON" },
        { t: "Printable report (PDF)", d: "Opens a clean report; choose “Save as PDF” in the print dialog.", a: printReport, l: "Open report" },
      ].map((x) => (
        <div key={x.t} className="flex flex-col justify-between gap-3 rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">{x.t}</h3>
            <p className="mt-1 text-xs text-text-muted">{x.d}</p>
          </div>
          <button type="button" onClick={x.a} disabled={Boolean(busy)} className={btn}>
            {x.l}
          </button>
        </div>
      ))}
    </div>
  );
}
