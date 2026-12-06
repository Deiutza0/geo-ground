const OWNERSHIP_STYLE = {
  private: { label: "Private", cls: "border-sky-500/40 bg-sky-500/10 text-sky-300" },
  state: { label: "State-owned", cls: "border-red-500/40 bg-red-500/10 text-red-300" },
  municipal: { label: "Municipal / local council", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  unknown: { label: "Unverified", cls: "border-border-subtle bg-surface-base text-text-muted" },
};

const PERMIT_STYLE = {
  likely: { label: "Permit likely obtainable", cls: "text-emerald-400" },
  conditional: { label: "Conditional – extra approvals needed", cls: "text-amber-400" },
  unlikely: { label: "Permit unlikely in current state", cls: "text-red-400" },
};

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border-subtle/50 pb-1.5">
      <span className="text-text-muted">{label}</span>
      <span className="text-right font-mono text-text-primary">{value ?? "—"}</span>
    </div>
  );
}

export default function LandPermitTab({ registry, loading, onContactAuthority }) {
  if (loading) {
    return <p className="p-2 text-xs text-text-muted">Loading land registry data...</p>;
  }
  if (!registry) {
    return <p className="p-2 text-xs text-text-muted">No land registry data available.</p>;
  }

  const own = OWNERSHIP_STYLE[registry.ownership?.type] || OWNERSHIP_STYLE.unknown;
  const permit = registry.permit;
  const permitStyle = PERMIT_STYLE[permit?.status] || PERMIT_STYLE.unlikely;
  const z = registry.zoning || {};

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Ownership
            </h3>
            <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${own.cls}`}>
              {own.label}
            </span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <Row label="Holder" value={registry.ownership?.holder} />
            <Row label="Cadastral no." value={registry.cadastral_number} />
            <Row label="Land book" value={registry.land_book} />
            <Row label="Land use" value={registry.land_use} />
          </div>
        </div>

        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Zoning
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            <Row label="Plan" value={z.plan} />
            <Row label="Buildable" value={z.buildable ? "Yes" : "No"} />
            <Row label="POT (max footprint)" value={z.pot != null ? `${z.pot}%` : null} />
            <Row label="CUT (max density)" value={z.cut} />
            <Row label="Max height" value={z.max_height} />
          </div>
          {registry.restrictions?.length > 0 && (
            <ul className="mt-3 space-y-1 text-[11px]">
              {registry.restrictions.map((r) => (
                <li
                  key={r.label}
                  className={r.blocking ? "text-red-300" : "text-amber-300"}
                >
                  {r.blocking ? "✕" : "!"} {r.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {permit && (
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Building Permit Feasibility
            </h3>
            <span className={`text-sm font-bold ${permitStyle.cls}`}>
              {permitStyle.label} • {permit.score}%
            </span>
          </div>
          <ul className="mt-3 space-y-1.5 text-xs">
            {permit.requirements.map((r) => (
              <li key={r.label} className="flex items-start gap-2">
                <span className={r.met ? "text-emerald-400" : "text-red-400"}>
                  {r.met ? "✓" : "✕"}
                </span>
                <span className="text-text-secondary">{r.label}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-text-muted">
            Estimated timeline: {permit.estimated_months} months
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onContactAuthority("primaria")}
              className="rounded-lg border border-accent-amber bg-surface-elevated px-3 py-1.5 text-xs font-bold text-accent-amber transition hover:bg-accent-amber hover:text-slate-950"
            >
              Ask City Hall
            </button>
            <button
              type="button"
              onClick={() => onContactAuthority("ocpi")}
              className="rounded-lg border border-border-subtle bg-surface-base px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:text-text-primary"
            >
              Request land book extract
            </button>
          </div>
        </div>
      )}

      <p className="text-[11px] italic text-text-muted">
        {registry.disclaimer} Source: {registry.provider_used}.
      </p>
    </div>
  );
}
