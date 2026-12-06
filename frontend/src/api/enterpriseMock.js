// Date mock pentru funcțiile Enterprise (registru funciar, autorități, echipă).
// Se folosesc doar când backend-ul nu răspunde. Nu sunt date oficiale.

export const AUTHORITIES = [
  {
    id: "primaria",
    name: "City Hall – Urban Planning (Primăria)",
    templates: [
      "Urban planning certificate request (Certificat de urbanism)",
      "Zoning status (PUG / PUZ) for this parcel",
      "Building permit pre-consultation",
    ],
  },
  {
    id: "ocpi",
    name: "Land Registry Office (OCPI / ANCPI)",
    templates: [
      "Land book extract request (Extras de Carte Funciară)",
      "Cadastral plan and ownership verification",
    ],
  },
  {
    id: "ads",
    name: "State Domains Agency (ADS)",
    templates: ["Concession / sale status of state-owned land"],
  },
  {
    id: "cj",
    name: "County Council (Consiliul Județean)",
    templates: ["Compatibility with the county development plan"],
  },
  {
    id: "apm",
    name: "Environmental Protection Agency (APM)",
    templates: ["Environmental opinion requirements (aviz de mediu)"],
  },
  {
    id: "isc",
    name: "State Construction Inspectorate (ISC)",
    templates: ["Report suspected unauthorised construction"],
  },
];

const DISCLAIMER =
  "Indicative data. Official ownership comes from an OCPI/ANCPI land book extract, and the building permit decision belongs to the issuing authority.";

const PRESETS = {
  "bucharest-a0-north": {
    cadastral_number: "234871",
    land_book: "CF 234871 Ilfov",
    ownership: { type: "private", holder: "Private legal entity (identity restricted)" },
    land_use: "Extravilan – arable",
    zoning: { plan: "PUG extravilan – PUZ required", buildable: false, pot: null, cut: null, max_height: null },
    restrictions: [{ label: "A0 motorway protection corridor (50 m)", blocking: false }],
    utilities: false,
  },
  "cluj-floresti": {
    cadastral_number: "318420",
    land_book: "CF 318420 Florești",
    ownership: { type: "private", holder: "Private individual (identity restricted)" },
    land_use: "Intravilan – residential",
    zoning: { plan: "PUG – residential (LM2)", buildable: true, pot: 35, cut: 1.2, max_height: "P+3" },
    restrictions: [],
    utilities: true,
  },
  "cluj-jucu-logistics": {
    cadastral_number: "412093",
    land_book: "CF 412093 Jucu",
    ownership: { type: "private", holder: "Private legal entity (identity restricted)" },
    land_use: "Intravilan – industrial / logistics",
    zoning: { plan: "PUZ approved – logistics", buildable: true, pot: 60, cut: 1.5, max_height: "P+2" },
    restrictions: [],
    utilities: true,
  },
  "timisoara-ghiroda": {
    cadastral_number: "157733",
    land_book: "CF 157733 Ghiroda",
    ownership: { type: "municipal", holder: "Local council (private domain of the administrative unit)" },
    land_use: "Intravilan – industrial",
    zoning: { plan: "PUZ approved – industrial", buildable: true, pot: 55, cut: 1.2, max_height: "P+2" },
    restrictions: [{ label: "Partial flood-risk zone – hydrological opinion needed", blocking: false }],
    utilities: false,
  },
  "timisoara-agricultural-reserve": {
    cadastral_number: "98214",
    land_book: "CF 98214 Timișoara",
    ownership: { type: "state", holder: "Romanian State – managed by ADS" },
    land_use: "Extravilan – arable (protected)",
    zoning: { plan: "PUG extravilan – no construction", buildable: false, pot: null, cut: null, max_height: null },
    restrictions: [{ label: "Agricultural land – category change needs approval", blocking: true }],
    utilities: false,
  },
};

export function evaluatePermit(reg) {
  const requirements = [
    {
      label: "Land is available for private development (not public domain)",
      met: reg.ownership.type === "private",
    },
    { label: "Zoning allows construction (approved PUG / PUZ)", met: Boolean(reg.zoning.buildable) },
    {
      label: "No blocking restrictions (protected land, heritage, flood)",
      met: !reg.restrictions.some((r) => r.blocking),
    },
    { label: "Utilities access (water, power, road)", met: Boolean(reg.utilities) },
  ];
  const metCount = requirements.filter((r) => r.met).length;
  const score = Math.round((metCount / requirements.length) * 100);
  const status = score >= 75 ? "likely" : score >= 50 ? "conditional" : "unlikely";
  const estimated_months = status === "likely" ? "3–6" : status === "conditional" ? "9–18" : "n/a";
  return { status, score, requirements, estimated_months };
}

export function buildMockLandRegistry(site) {
  const preset = PRESETS[site?.id];
  const base = preset || {
    cadastral_number: null,
    land_book: null,
    ownership: { type: "unknown", holder: "Not verified – request a land book extract" },
    land_use: "Unknown",
    zoning: { plan: "Unknown", buildable: false, pot: null, cut: null, max_height: null },
    restrictions: [],
    utilities: false,
  };
  return {
    site_id: site?.id,
    ...base,
    permit: evaluatePermit(base),
    disclaimer: DISCLAIMER,
    provider_used: "mock",
    generated_at: new Date().toISOString(),
  };
}

// ---- localStorage (doar pentru modul mock) ----
export function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage indisponibil */
  }
}

export const DEFAULT_TEAM = [
  { id: "u1", name: "You", email: "owner@company.com", role: "owner", status: "active" },
  { id: "u2", name: "Andrei Pop", email: "andrei.pop@company.com", role: "analyst", status: "active" },
];
