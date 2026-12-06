// Date de zonare ILUSTRATIVE pentru site-urile demo (mock + cele 7 din sites.geojson).
// NU sunt verificate juridic: poligoanele din demo sunt placeholdere, iar statutul
// real al unei parcele se confirmă din certificatul de urbanism și extrasul de carte
// funciară. Când echipa are datele reale (Dipsan), se înlocuiesc doar valorile de aici.
//
// Câmpuri:
//   landStatus   : "intravilan" | "extravilan"
//   urbanismDoc  : "PUG" | "PUZ" | "PUD" | null  (documentul care reglementează zona)
//   floodZone    : true dacă ar fi în zonă inundabilă
//   protectedArea: "none" | "natura2000" | "monument-zone"
//   utilities    : true dacă există racorduri (apă, curent) în apropiere
//   roadAccess   : true dacă are acces la drum public

export const ZONING_DISCLAIMER =
  "Illustrative zoning data. Satellite signals do not replace the Urbanism Certificate " +
  "(Certificat de Urbanism) or the land registry extract; verify both with the local city hall.";

// Fiecare intrare se potrivește după id exact SAU după un cuvânt-cheie din numele site-ului
// (site-urile din API au alte id-uri decât cele din mock).
const ZONING_ENTRIES = [
  // --- site-uri mock ---
  { match: ["bucharest-a0-north", "a0 corridor"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["cluj-floresti", "florești residential", "floresti residential"], landStatus: "intravilan", urbanismDoc: "PUG", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["cluj-jucu-logistics", "jucu logistics"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["timisoara-ghiroda", "ghiroda"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: true, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["timisoara-agricultural-reserve", "agricultural plot"], landStatus: "extravilan", urbanismDoc: null, floodZone: true, protectedArea: "none", utilities: false, roadAccess: false },
  // --- site-uri din sites.geojson / API ---
  { match: ["tetarom"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["lomb", "innovation park"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["florești west", "floresti west"], landStatus: "intravilan", urbanismDoc: "PUG", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["pipera"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["chiajna", "a1 west"], landStatus: "intravilan", urbanismDoc: "PUZ", floodZone: false, protectedArea: "none", utilities: true, roadAccess: true },
  { match: ["giarmata", "dumbrăvița", "dumbravita"], landStatus: "extravilan", urbanismDoc: null, floodZone: false, protectedArea: "none", utilities: false, roadAccess: true },
  { match: ["șagului", "sagului"], landStatus: "intravilan", urbanismDoc: "PUG", floodZone: true, protectedArea: "none", utilities: true, roadAccess: true },
];

/** Returnează datele de zonare ale unui site sau null dacă nu se cunosc. */
export function getZoning(site) {
  if (!site) return null;
  const haystack = `${site.id ?? ""} ${site.name ?? ""}`.toLowerCase();
  const entry = ZONING_ENTRIES.find((candidate) =>
    candidate.match.some((key) => haystack.includes(key)),
  );
  if (!entry) return null;
  const zoning = { ...entry };
  delete zoning.match;
  return zoning;
}
