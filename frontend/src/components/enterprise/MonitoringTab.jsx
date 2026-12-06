import { useState } from "react";
import { readStore, writeStore } from "../../api/enterpriseMock.js";

const PREFS_KEY = "geoground-alert-prefs";

export default function MonitoringTab({ site, sites, onSelectSite }) {
  const [prefs, setPrefs] = useState(() => readStore(PREFS_KEY, {}));
  const list = Array.isArray(sites) ? sites : [];
  const alerts = Array.isArray(site.alerts) ? site.alerts : [];
  const totalAlerts = list.reduce((n, s) => n + (Array.isArray(s.alerts) ? s.alerts.length : 0), 0);
  const amber = list.filter((s) => s.status === "amber").length;
  const current = prefs[site.id] || { email: false, inApp: true };

  function toggle(key) {
    const next = { ...prefs, [site.id]: { ...current, [key]: !current[key] } };
    setPrefs(next);
    writeStore(PREFS_KEY, next);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-center text-xs">
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-3">
          <p className="text-text-muted">Monitored parcels</p>
          <p className="font-mono text-sm font-bold text-text-primary">{list.length}</p>
        </div>
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-3">
          <p className="text-text-muted">With active signal</p>
          <p className="font-mono text-sm font-bold text-amber-400">{amber}</p>
        </div>
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-3">
          <p className="text-text-muted">Open alerts</p>
          <p className="font-mono text-sm font-bold text-accent-amber">{totalAlerts}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Alerts — {site.name}
          </h3>
          <div className="mt-3 space-y-2">
            {alerts.length === 0 ? (
              <p className="text-xs text-text-muted">No physical anomalies or construction alerts for this site.</p>
            ) : (
              alerts.map((alert) => (
                <div key={alert.id || alert.title} className="rounded-lg border border-border-subtle bg-surface-base p-3 text-xs">
                  <p className="font-semibold text-amber-400">{alert.title}</p>
                  <div className="mt-1 flex justify-between text-[11px] text-text-muted">
                    <span>{alert.confirmed_by_radar ? "✓ Confirmed by SAR Radar" : "• Optical Signal Only"}</span>
                    <span>{alert.duration_months ? `${alert.duration_months} months active` : "Recently detected"}</span>
                  </div>
                  {alert.detected_at && (
                    <p className="mt-0.5 text-[11px] text-text-muted">Detected: {alert.detected_at}</p>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="mt-4 border-t border-border-subtle pt-3 text-xs text-text-secondary">
            <p className="mb-1.5 font-medium text-text-primary">Notifications for this parcel</p>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={current.inApp} onChange={() => toggle("inApp")} className="accent-amber-500" />
              In-app alerts
            </label>
            <label className="mt-1 flex items-center gap-2">
              <input type="checkbox" checked={current.email} onChange={() => toggle("email")} className="accent-amber-500" />
              Email alerts
            </label>
            <p className="mt-1.5 text-[11px] text-text-muted">
              Preferences are saved in this browser. Email delivery needs the backend.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Portfolio watchlist
          </h3>
          <div className="mt-2 max-h-[340px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-border-subtle bg-surface-elevated text-text-muted">
                <tr>
                  <th className="py-1.5">Parcel</th>
                  <th className="py-1.5">Status</th>
                  <th className="py-1.5">Alerts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/30 text-text-secondary">
                {list.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onSelectSite?.(s.id)}
                    className={`cursor-pointer hover:bg-surface-base/50 ${s.id === site.id ? "bg-surface-base/60" : ""}`}
                  >
                    <td className="py-2 text-text-primary">{s.name}</td>
                    <td className={`py-2 font-mono ${s.status === "amber" ? "text-amber-400" : "text-emerald-400"}`}>
                      {(s.status || "green").toUpperCase()}
                    </td>
                    <td className="py-2 font-mono">{Array.isArray(s.alerts) ? s.alerts.length : 0}</td>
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
