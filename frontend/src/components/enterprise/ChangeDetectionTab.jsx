import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useTimeline from "./useTimeline.js";
import { analyseSeries, baselineStats, classifyChange, DEFAULT_THRESHOLDS } from "../../utils/changeAnalysis.js";

const LEVEL_CLS = {
  high: "border-red-500/40 bg-red-500/10 text-red-300",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  low: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
};
const TOOLTIP_STYLE = { background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 11 };

function Metric({ label, from, to, unit = "", digits = 2, badWhen }) {
  const delta = to - from;
  const bad = badWhen === "down" ? delta < 0 : delta > 0;
  return (
    <div className="rounded-lg border border-border-subtle bg-surface-elevated p-3 text-xs">
      <p className="text-text-muted">{label}</p>
      <p className="mt-1 font-mono text-text-secondary">
        {from.toFixed(digits)} → <span className="text-text-primary">{to.toFixed(digits)}</span>
        {unit}
      </p>
      <p className={`mt-0.5 font-mono text-sm font-bold ${bad && Math.abs(delta) > 0.001 ? "text-amber-400" : "text-emerald-400"}`}>
        {delta >= 0 ? "+" : ""}
        {delta.toFixed(digits)}
        {unit}
      </p>
    </div>
  );
}

export default function ChangeDetectionTab({ site, activeYear }) {
  const { points, loading } = useTimeline(site.id);
  const [fromYear, setFromYear] = useState(2015);

  const baseline = useMemo(() => baselineStats(points, 2000, 2015), [points]);
  const analysis = useMemo(() => analyseSeries(points, baseline, DEFAULT_THRESHOLDS), [points, baseline]);

  if (loading) return <p className="p-2 text-xs text-text-muted">Loading change detection...</p>;
  if (points.length === 0) return <p className="p-2 text-xs text-text-muted">No timeline data for this parcel.</p>;

  const a = points.find((p) => p.year === fromYear) || points[0];
  const b = points.find((p) => p.year === activeYear) || points[points.length - 1];
  const cls = classifyChange(b.ndvi - a.ndvi, b.sar_db - a.sar_db);
  const alerts = Array.isArray(site.alerts) ? site.alerts : [];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Compare two moments in time
          </h3>
          <label className="flex items-center gap-2 text-xs text-text-muted">
            From year
            <input
              type="number"
              min={2000}
              max={Math.max(2000, activeYear - 1)}
              value={fromYear}
              onChange={(e) => setFromYear(Number(e.target.value))}
              className="w-20 rounded border border-border-subtle bg-surface-base px-2 py-1 font-mono text-text-primary"
            />
            <span>
              to <span className="font-mono text-accent-amber">{activeYear}</span> (timeline slider)
            </span>
          </label>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Metric label="NDVI (vegetation)" from={a.ndvi} to={b.ndvi} badWhen="down" />
          <Metric label="SAR VV (radar, dB)" from={a.sar_db} to={b.sar_db} unit=" dB" digits={1} badWhen="up" />
          <Metric label="Surface temperature" from={a.lst_c} to={b.lst_c} unit=" °C" digits={1} badWhen="up" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded border px-2 py-0.5 font-semibold ${LEVEL_CLS[cls.level]}`}>{cls.label}</span>
          <span className="text-text-muted">{cls.agreement}</span>
        </div>
      </div>

      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Year-over-year NDVI change
          </h3>
          <span className="text-[11px] text-text-muted">
            {analysis.onsetYear
              ? `Change onset detected: ${analysis.onsetYear} (vs 2000–2015 baseline)`
              : "No sustained change vs 2000–2015 baseline"}
          </span>
        </div>
        <div className="mt-2 h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analysis.rows}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <ReferenceLine x={activeYear} stroke="#eab308" strokeDasharray="4 4" />
              <Bar dataKey="ndviYoY" name="NDVI Δ vs previous year">
                {analysis.rows.map((r) => (
                  <Cell key={r.year} fill={r.cls.key === "stable" ? "#64748b" : r.cls.level === "high" ? "#ef4444" : "#eab308"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-[11px] text-text-muted">
          Grey = within normal range • Yellow = single-signal change • Red = optical and radar agree
        </p>
      </div>

      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Detected events &amp; alerts
        </h3>
        <ul className="mt-2 space-y-1.5 text-xs">
          {analysis.onsetYear && (
            <li className="text-text-secondary">
              <span className="font-mono text-accent-amber">{analysis.onsetYear}</span> – sustained deviation from
              baseline begins (historical context).
            </li>
          )}
          {alerts.map((al) => (
            <li key={al.id || al.title} className="text-text-secondary">
              <span className="font-mono text-accent-amber">{al.detected_at || "recent"}</span> – {al.title}
              {al.confirmed_by_radar ? " (radar-confirmed)" : " (optical only)"}
            </li>
          ))}
          {!analysis.onsetYear && alerts.length === 0 && (
            <li className="text-text-muted">No change events detected for this parcel.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
