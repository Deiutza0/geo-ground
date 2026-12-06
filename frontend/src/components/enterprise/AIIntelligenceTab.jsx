import { useState } from "react";
import ExecutiveBriefCard from "../ai/ExecutiveBriefCard";
import { sendSiteChatMessage } from "../../api/intelligenceApi.js";

const ANALYSES = [
  {
    id: "drivers",
    title: "Explain change drivers",
    prompt: "Explain what is driving the physical change on this parcel, using NDVI and SAR evidence.",
  },
  {
    id: "risk",
    title: "Construction risk assessment",
    prompt: "Assess the likelihood and stage of construction activity on this parcel and what to monitor next.",
  },
  {
    id: "baseline",
    title: "Compare with 2000–2015 baseline",
    prompt: "Compare current activity against the 2000–2015 baseline and highlight deviations.",
  },
  {
    id: "dd",
    title: "Due-diligence summary",
    prompt: "Write a due-diligence summary for an investor: physical changes, ownership, zoning and permit outlook.",
  },
];

function landContext(registry) {
  if (!registry) return "";
  return ` Context: ownership=${registry.ownership?.type}, zoning=${registry.zoning?.plan}, buildable=${registry.zoning?.buildable}, permit feasibility=${registry.permit?.status} (${registry.permit?.score}%).`;
}

export default function AIIntelligenceTab({ site, activeYear, registry }) {
  const [results, setResults] = useState({});
  const [running, setRunning] = useState("");

  async function run(a) {
    if (running) return;
    setRunning(a.id);
    try {
      const res = await sendSiteChatMessage(site.id, {
        message: a.prompt + landContext(registry),
        activeYear,
        history: [],
      });
      setResults((prev) => ({ ...prev, [`${site.id}:${a.id}`]: res }));
    } catch (err) {
      setResults((prev) => ({
        ...prev,
        [`${site.id}:${a.id}`]: { reply: `Analysis failed: ${err.message}`, isError: true },
      }));
    } finally {
      setRunning("");
    }
  }

  return (
    <div className="space-y-4">
      <ExecutiveBriefCard siteId={site.id} />

      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          AI analyses for {site.name} • focus {activeYear}
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {ANALYSES.map((a) => {
            const res = results[`${site.id}:${a.id}`];
            return (
              <div key={a.id} className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface-base p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-text-primary">{a.title}</p>
                  <button
                    type="button"
                    onClick={() => run(a)}
                    disabled={Boolean(running)}
                    className="rounded border border-accent-amber px-2.5 py-1 font-bold text-accent-amber transition hover:bg-accent-amber hover:text-slate-950 disabled:opacity-50"
                  >
                    {running === a.id ? "Running..." : res ? "Re-run" : "Run"}
                  </button>
                </div>
                {res && (
                  <>
                    <p className={`whitespace-pre-line leading-relaxed ${res.isError ? "text-red-300" : "text-text-secondary"}`}>
                      {res.reply}
                    </p>
                    {res.provider_used && (
                      <span className="font-mono text-[10px] text-text-muted">{res.provider_used}</span>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-text-muted">
          Without the backend, answers are placeholders. For follow-up questions use the Site Analyst chat on the right.
        </p>
      </div>
    </div>
  );
}
