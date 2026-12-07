import { useState } from "react";
import { ZONING_DISCLAIMER } from "../../data/zoningData";
import { DEFAULT_FILTERS, countActiveFilters } from "../../utils/siteFilters";

function CheckboxRow({ id, label, checked, onChange }) {
  return (
    <label htmlFor={id} className="gg-check">
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

// On phones the filters start folded, so the map is visible without scrolling.
function startsOpen() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return !window.matchMedia("(max-width: 768px)").matches;
}

export default function SiteFilterPanel({ filters, onChange, shownCount, totalCount }) {
  const [open, setOpen] = useState(startsOpen);
  const update = (patch) => onChange({ ...filters, ...patch });
  const activeCount = countActiveFilters(filters);

  return (
    <div className="gg-card gg-filters">
      <div className="gg-card__head gg-filters__head">
        <h3 className="gg-card__title">
          Land filters
          {activeCount > 0 && <span className="gg-chip gg-chip--amber gg-filters__count">{activeCount} active</span>}
        </h3>
        <div className="gg-filters__actions">
          <span className="gg-muted" data-testid="filter-count">
            {shownCount} of {totalCount} parcels
          </span>
          <button type="button" className="gg-btn" onClick={() => onChange(DEFAULT_FILTERS)} disabled={activeCount === 0}>
            Reset
          </button>
          <button type="button" className="gg-btn" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {open && (
        <>
          <div className="gg-filters__grid">
            <div className="gg-field">
              <label htmlFor="filter-area" className="gg-label">
                Minimum area · <span className="gg-filters__value">{filters.minAreaHa} ha</span>
              </label>
              <input
                id="filter-area"
                type="range"
                min={0}
                max={30}
                step={1}
                value={filters.minAreaHa}
                onChange={(event) => update({ minAreaHa: Number(event.target.value) })}
              />
            </div>

            <div className="gg-field">
              <label htmlFor="filter-land-status" className="gg-label">Land status</label>
              <select id="filter-land-status" value={filters.landStatus} onChange={(event) => update({ landStatus: event.target.value })}>
                <option value="all">All</option>
                <option value="intravilan">Intravilan (built-up area)</option>
                <option value="extravilan">Extravilan (outside built-up area)</option>
              </select>
            </div>

            <div className="gg-filters__checks">
              <CheckboxRow id="filter-flood" label="Exclude flood-risk zones" checked={filters.excludeFloodZone} onChange={(value) => update({ excludeFloodZone: value })} />
              <CheckboxRow id="filter-protected" label="Exclude protected areas" checked={filters.excludeProtectedArea} onChange={(value) => update({ excludeProtectedArea: value })} />
              <CheckboxRow id="filter-utilities" label="Utilities nearby" checked={filters.requireUtilities} onChange={(value) => update({ requireUtilities: value })} />
              <CheckboxRow id="filter-road" label="Public road access" checked={filters.requireRoadAccess} onChange={(value) => update({ requireRoadAccess: value })} />
            </div>
          </div>

          <p className="gg-muted gg-filters__note">{ZONING_DISCLAIMER}</p>
        </>
      )}
    </div>
  );
}
