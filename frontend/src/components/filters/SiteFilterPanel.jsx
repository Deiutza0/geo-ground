import { ZONING_DISCLAIMER } from "../../data/zoningData";
import { DEFAULT_FILTERS, countActiveFilters } from "../../utils/siteFilters";

function CheckboxRow({ id, label, checked, onChange }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-3.5 w-3.5 accent-amber-500"
      />
      {label}
    </label>
  );
}

export default function SiteFilterPanel({ filters, onChange, shownCount, totalCount }) {
  const update = (patch) => onChange({ ...filters, ...patch });
  const activeCount = countActiveFilters(filters);

  return (
    <div className="rounded-lg border border-border-subtle bg-surface-elevated p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-text-primary">
          Land Filters
          {activeCount > 0 && (
            <span className="ml-2 rounded border border-border-subtle bg-surface-base px-1.5 py-0.5 font-mono text-[10px] text-accent-amber">
              {activeCount} active
            </span>
          )}
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-text-muted">
          <span data-testid="filter-count">
            {shownCount} of {totalCount} parcels
          </span>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_FILTERS)}
            disabled={activeCount === 0}
            className="rounded border border-border-subtle px-2 py-0.5 text-text-secondary transition hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-area" className="text-[11px] text-text-muted">
            Minimum area: <span className="font-mono text-text-primary">{filters.minAreaHa} ha</span>
          </label>
          <input
            id="filter-area"
            type="range"
            min={0}
            max={30}
            step={1}
            value={filters.minAreaHa}
            onChange={(event) => update({ minAreaHa: Number(event.target.value) })}
            className="h-1.5 w-full cursor-pointer accent-amber-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="filter-land-status" className="text-[11px] text-text-muted">
            Land status
          </label>
          <select
            id="filter-land-status"
            value={filters.landStatus}
            onChange={(event) => update({ landStatus: event.target.value })}
            className="rounded border border-border-subtle bg-surface-base px-2 py-1 text-xs text-text-primary"
          >
            <option value="all">All</option>
            <option value="intravilan">Intravilan (built-up area)</option>
            <option value="extravilan">Extravilan (outside built-up area)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <CheckboxRow id="filter-flood" label="Exclude flood-risk zones" checked={filters.excludeFloodZone} onChange={(value) => update({ excludeFloodZone: value })} />
          <CheckboxRow id="filter-protected" label="Exclude protected areas" checked={filters.excludeProtectedArea} onChange={(value) => update({ excludeProtectedArea: value })} />
          <CheckboxRow id="filter-utilities" label="Utilities nearby" checked={filters.requireUtilities} onChange={(value) => update({ requireUtilities: value })} />
          <CheckboxRow id="filter-road" label="Public road access" checked={filters.requireRoadAccess} onChange={(value) => update({ requireRoadAccess: value })} />
        </div>
      </div>

      <p className="mt-3 text-[10px] leading-snug text-text-muted">{ZONING_DISCLAIMER}</p>
    </div>
  );
}
