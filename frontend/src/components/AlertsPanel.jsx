import React from "react";

export default function AlertsPanel({ site, loading }) {
  if (loading) {
    return (
      <div className="rounded-xl border border-border-subtle bg-surface-card p-4 text-xs text-text-muted">
        Loading site alerts...
      </div>
    );
  }

  if (!site) {
    return (
      <div className="rounded-xl border border-border-subtle bg-surface-card p-4 text-xs text-text-muted">
        Select a parcel on the map to inspect active alerts.
      </div>
    );
  }

  const alerts = Array.isArray(site.alerts) ? site.alerts : [];

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card p-4">
      <div className="flex items-center justify-between border-b border-border-subtle pb-3">
        <h2 className="text-sm font-semibold text-text-primary">
          Site Alerts &amp; Signal Detection
        </h2>
        <span className="rounded-md border border-border-subtle bg-surface-base px-2 py-0.5 text-[11px] text-text-muted">
          {alerts.length} {alerts.length === 1 ? "Alert" : "Alerts"}
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        {alerts.length === 0 ? (
          <p className="py-2 text-xs text-text-muted">
            No physical anomalies or construction alerts detected for this site.
          </p>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id || alert.title}
              className="rounded-lg border border-border-subtle bg-surface-elevated p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-amber-400">{alert.title}</p>
                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  {alert.status || "ALERT"}
                </span>
              </div>

              {alert.description && (
                <p className="mt-1 text-text-secondary">{alert.description}</p>
              )}

              <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted">
                <span>
                  {alert.confirmed_by_radar
                    ? "✓ Confirmed by SAR Radar"
                    : "• Optical Signal Only"}
                </span>
                <span>
                  {alert.duration_months
                    ? `${alert.duration_months} months active`
                    : "Recently detected"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}