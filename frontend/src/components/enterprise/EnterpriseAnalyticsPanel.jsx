import MapPanel from "../MapPanel";

export default function EnterpriseAnalyticsPanel({
  sites = [],
  site,
  selectedSiteId,
  onSelectSite,
  recenterSignal = 0,
  onRecenter,
  activeYear,
}) {
  return (
    <div className="flex flex-col gap-4">
      <MapPanel
        sites={sites}
        activeYear={activeYear}
        selectedSiteId={selectedSiteId}
        onSelectSite={onSelectSite}
        recenterSignal={recenterSignal}
        onRecenter={onRecenter}
      />

      <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border-subtle p-4 text-center text-sm text-text-muted">
        <p className="font-medium text-text-primary">
          Enterprise Analytics {site ? `— ${site.name}` : ""}
        </p>
        <p className="mt-1 text-xs">
          Correlation Charts, Coordinate Table &amp; CSV Export (Focus year: {activeYear})
        </p>
      </div>
    </div>
  );
}