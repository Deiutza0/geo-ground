import { getZoning } from "../data/zoningData";

function yesNo(value) {
  return value ? "Yes" : "No";
}

export default function SiteDetailsCard({ site, loading }) {
  const zoning = getZoning(site);
  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card p-4">
      <h2 className="text-sm font-semibold text-text-primary">
        Site Details &amp; Alerts
      </h2>

      {loading ? (
        <p className="mt-2 text-xs text-text-muted">Loading sites...</p>
      ) : site ? (
        <div className="mt-2 space-y-2 text-xs">
          <p className="font-medium text-text-primary">{site.name}</p>
          <p className="text-text-muted">
            Region: {site.city || site.region || "—"} • Status:{" "}
            {site.latest_alert?.signal_type || site.status || "—"}
          </p>
          {zoning && (
            <div className="rounded-md border border-border-subtle bg-surface-elevated p-2 text-text-secondary">
              <p className="font-medium text-text-primary">Zoning (illustrative)</p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {zoning.landStatus} • {zoning.urbanismDoc || "no urbanism plan"} • flood risk: {yesNo(zoning.floodZone)} • protected area: {zoning.protectedArea === "none" ? "No" : zoning.protectedArea} • utilities: {yesNo(zoning.utilities)} • road access: {yesNo(zoning.roadAccess)}
              </p>
              <p className="mt-1 text-[10px] text-text-muted">
                Confirm with the Urbanism Certificate and land registry extract.
              </p>
            </div>
          )}
          {Array.isArray(site.alerts) && site.alerts.length > 0 && (
            <div className="space-y-1 pt-1">
              {site.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-md border border-border-subtle bg-surface-elevated p-2 text-text-secondary"
                >
                  <p className="font-medium text-amber-400">{alert.title}</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {alert.confirmed_by_radar ? "Confirmed by Radar" : "Unconfirmed"}
                    {alert.duration_months !== null && alert.duration_months !== undefined
                      ? ` • ${alert.duration_months} months active`
                      : ""}
                    {alert.winter_uncertain ? " • Uncertain (winter data)" : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-1 text-xs text-text-muted">
          Select a site polygon on the map to inspect alerts and telemetry.
        </p>
      )}
    </div>
  );
}