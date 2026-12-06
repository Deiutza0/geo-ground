/**
 * Turns the backend's `provider_used` value into a short, readable label.
 * The model version is shown only when the backend sends it, never guessed.
 *   "gemini:gemini-2.5-flash"         → "Gemini 2.5 Flash"
 *   "groq:llama-3.3-70b-versatile"    → "Llama 3.3 · Groq"
 *   "groq"                            → "Groq"
 */
export function formatAiProvider(provider) {
  const raw = String(provider ?? "").trim();
  if (!raw) return "";

  if (/mock|demo/i.test(raw)) return "Demo data";
  if (/offline|rule|deterministic|template|heuristic/i.test(raw)) return "Rule-based · Offline";

  // "gemini:gemini-…" — read the model part, after the provider prefix
  const gemini = raw.replace(/^gemini[:/]\s*(?=gemini)/i, "").match(/gemini(?:[-_ ]?(\d+(?:\.\d+)?))?(?:[-_ ]?(flash[-_ ]?lite|flash|pro))?/i);
  if (gemini) {
    const tier = gemini[2]
      ?.toLowerCase()
      .replace(/[-_ ]/g, "")
      .replace("flashlite", "flash Lite")
      .replace(/^./, (c) => c.toUpperCase());
    return ["Gemini", gemini[1], tier].filter(Boolean).join(" ");
  }

  const llama = raw.match(/llama[-_ ]?(\d+(?:\.\d+)?)?/i);
  const isGroq = /groq/i.test(raw);
  if (llama) return `Llama${llama[1] ? ` ${llama[1]}` : ""}${isGroq || /versatile|instant/i.test(raw) ? " · Groq" : ""}`;
  if (isGroq) return "Groq";

  if (/fallback/i.test(raw)) return "Rule-based · Offline";
  return raw;
}
