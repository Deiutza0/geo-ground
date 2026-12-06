import { getZoning } from "../data/zoningData";

function yesNo(value) {
  return value ? "Yes" : "No";
}

export default function SiteDetailsCard({ site, loading }) {
  const zoning = getZoning(site);
  return (
    <div className="gg-card">
      <div className="gg-card__head">
        <h2 className="gg-card__title">Site details</h2>
        {site && (
          <span className={`gg-chip ${site.status === "amber" ? "gg-chip--amber" : "gg-chip--green"}`}>
            {site.latest_alert?.signal_type || site.status || "—"}
          </span>
        )}
      </div>

      {loading ? (
        <p className="gg-muted">Loading sites…</p>
      ) : site ? (
        <div className="gg-details">
          <div>
            <p className="gg-details__name">{site.name}</p>
            <p className="gg-muted">{site.city || site.region || "—"}</p>
          </div>

          {zoning && (
            <div className="gg-card gg-card--inset gg-details__box">
              <p className="gg-label">Zoning · illustrative</p>
              <div className="gg-rows">
                <div className="gg-row"><span>Land</span><span>{zoning.landStatus}</span></div>
                <div className="gg-row"><span>Urbanism plan</span><span>{zoning.urbanismDoc || "none"}</span></div>
                <div className="gg-row"><span>Flood risk</span><span>{yesNo(zoning.floodZone)}</span></div>
                <div className="gg-row"><span>Protected area</span><span>{zoning.protectedArea === "none" ? "No" : zoning.protectedArea}</span></div>
                <div className="gg-row"><span>Utilities</span><span>{yesNo(zoning.utilities)}</span></div>
                <div className="gg-row"><span>Road access</span><span>{yesNo(zoning.roadAccess)}</span></div>
              </div>
              <p className="gg-muted gg-details__note">
                Confirm with the Urbanism Certificate and land registry extract.
              </p>
            </div>
          )}

          {Array.isArray(site.alerts) &&
            site.alerts.map((alert) => (
              <div key={alert.id} className="gg-alert">
                <span className="gg-dot gg-dot--amber" />
                <div>
                  <p className="gg-alert__title">{alert.title}</p>
                  <p className="gg-muted">
                    {alert.confirmed_by_radar ? "Confirmed by radar" : "Unconfirmed"}
                    {alert.duration_months !== null && alert.duration_months !== undefined
                      ? ` · ${alert.duration_months} months active`
                      : ""}
                    {alert.winter_uncertain ? " · Uncertain (winter data)" : ""}
                  </p>
                </div>
              </div>
            ))}
        </div>
      ) : (
        <p className="gg-muted">Select a parcel on the map to inspect alerts and telemetry.</p>
      )}
    </div>
  );
}
