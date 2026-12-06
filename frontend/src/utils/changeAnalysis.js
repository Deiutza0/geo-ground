// Analiză de schimbare din seria de timp (NDVI = vegetație, SAR VV = radar).
// Pragurile sunt orientative și reglabile din interfață.

export const DEFAULT_THRESHOLDS = { ndviDrop: 0.1, sarRise: 1.5 };

export function mean(values) {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function std(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

export function baselineStats(points, from = 2000, to = 2015) {
  const slice = points.filter((p) => p.year >= from && p.year <= to);
  const ndvi = slice.map((p) => p.ndvi);
  const sar = slice.map((p) => p.sar_db);
  const lst = slice.map((p) => p.lst_c);
  return {
    n: slice.length,
    ndvi: { mean: mean(ndvi), std: std(ndvi) },
    sar: { mean: mean(sar), std: std(sar) },
    lst: { mean: mean(lst), std: std(lst) },
  };
}

export function classifyChange(ndviDelta, sarDelta, t = DEFAULT_THRESHOLDS) {
  const optical = -ndviDelta >= t.ndviDrop;
  const radar = sarDelta >= t.sarRise;
  if (optical && radar) {
    return { key: "structural", label: "Land conversion / structural buildup", level: "high", agreement: "Optical + radar agree" };
  }
  if (optical) {
    return { key: "vegetation", label: "Vegetation loss (optical only)", level: "medium", agreement: "Optical only – may be seasonal" };
  }
  if (radar) {
    return { key: "radar", label: "Radar change (not seen by optical)", level: "medium", agreement: "Radar only – verify on site" };
  }
  return { key: "stable", label: "Stable", level: "low", agreement: "No signal above thresholds" };
}

// Compară fiecare an cu media perioadei de referință.
export function analyseSeries(points, baseline, t = DEFAULT_THRESHOLDS) {
  const rows = points.map((p, i) => {
    const ndviDelta = p.ndvi - baseline.ndvi.mean;
    const sarDelta = p.sar_db - baseline.sar.mean;
    const prev = points[i - 1];
    return {
      year: p.year,
      ndvi: p.ndvi,
      sar_db: p.sar_db,
      lst_c: p.lst_c,
      ndviDelta: Number(ndviDelta.toFixed(3)),
      sarDelta: Number(sarDelta.toFixed(2)),
      ndviYoY: prev ? Number((p.ndvi - prev.ndvi).toFixed(3)) : 0,
      sarYoY: prev ? Number((p.sar_db - prev.sar_db).toFixed(2)) : 0,
      cls: classifyChange(ndviDelta, sarDelta, t),
    };
  });
  // Anul de început = primul an dintr-o serie de cel puțin 2 ani consecutivi cu semnal.
  const flagged = (r) => r.cls.key !== "stable";
  const onset = rows.find((r, i) => flagged(r) && rows[i + 1] && flagged(rows[i + 1]));
  return { rows, onsetYear: onset ? onset.year : null };
}
