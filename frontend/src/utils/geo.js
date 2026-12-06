// Convertește un punct [lon, lat] (GeoJSON) în [lat, lon] (Leaflet)
export function lonLatToLatLng(coord) {
  if (!Array.isArray(coord) || coord.length < 2) return null;
  const [lon, lat] = coord;
  if (typeof lon !== "number" || typeof lat !== "number") return null;
  return [lat, lon];
}

// Convertește un inel de poligon GeoJSON [[lon, lat], ...] în perechi [[lat, lon], ...]
export function ringToLatLngs(ring = []) {
  if (!Array.isArray(ring)) return [];
  return ring.map(lonLatToLatLng).filter(Boolean);
}

// Transformă colțurile desenate [[lat, lon], ...] (Leaflet) într-un inel GeoJSON închis [[lon, lat], ...]
export function latLngsToRing(points = []) {
  const ring = points.map(([lat, lon]) => [Number(lon.toFixed(6)), Number(lat.toFixed(6))]);
  return ring.length > 0 ? [...ring, ring[0]] : [];
}

// Formatează o suprafață în metri pătrați (ex. 142000 -> "142,000 m²")
export function formatAreaM2(area) {
  if (typeof area !== "number" || Number.isNaN(area)) return "—";
  return `${Math.round(area).toLocaleString("en-US")} m²`;
}

// Verifică dacă o lună (1-12) este în sezonul de iarnă (decembrie, ianuarie, februarie)
export function isWinterMonth(month) {
  return month === 12 || month === 1 || month === 2;
}