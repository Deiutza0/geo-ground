import { getZoning } from "../data/zoningData";

export const DEFAULT_FILTERS = {
  minAreaHa: 0,
  landStatus: "all", // "all" | "intravilan" | "extravilan"
  excludeFloodZone: false,
  excludeProtectedArea: false,
  requireUtilities: false,
  requireRoadAccess: false,
};

export function countActiveFilters(filters) {
  return Object.keys(DEFAULT_FILTERS).filter((key) => filters[key] !== DEFAULT_FILTERS[key]).length;
}

/** Suprafața unui site în hectare (din area_m2 sau area_hectares). */
export function siteAreaHa(site) {
  if (typeof site?.area_hectares === "number") return site.area_hectares;
  if (typeof site?.area_m2 === "number") return site.area_m2 / 10000;
  return null;
}

/**
 * Un site fără date de zonare nu trece de un filtru care cere o proprietate
 * cunoscută, ca să nu afișăm ca „sigur" ceva ce nu am verificat.
 */
export function siteMatchesFilters(site, filters) {
  if (filters.minAreaHa > 0) {
    const area = siteAreaHa(site);
    if (area === null || area < filters.minAreaHa) return false;
  }

  const needsZoning =
    filters.landStatus !== "all" ||
    filters.excludeFloodZone ||
    filters.excludeProtectedArea ||
    filters.requireUtilities ||
    filters.requireRoadAccess;
  if (!needsZoning) return true;

  const zoning = getZoning(site);
  if (!zoning) return false;

  if (filters.landStatus !== "all" && zoning.landStatus !== filters.landStatus) return false;
  if (filters.excludeFloodZone && zoning.floodZone) return false;
  if (filters.excludeProtectedArea && zoning.protectedArea !== "none") return false;
  if (filters.requireUtilities && !zoning.utilities) return false;
  if (filters.requireRoadAccess && !zoning.roadAccess) return false;
  return true;
}

export function filterSites(sites, filters) {
  if (!Array.isArray(sites)) return [];
  return sites.filter((site) => siteMatchesFilters(site, filters));
}
