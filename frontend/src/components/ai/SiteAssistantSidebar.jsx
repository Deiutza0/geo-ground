import { useEffect, useRef, useState } from "react";
import { sendSiteChatMessage } from "../../api/intelligenceApi.js";
import { formatAiProvider } from "../../utils/aiProvider.js";

const QUICK_PROMPTS = [
  "Summarize physical ground changes on this parcel.",
  "How do optical NDVI and SAR radar signals correlate here?",
  "Compare current activity against the 2000–2015 baseline.",
];

export default function SiteAssistantSidebar({ activeSite, activeYear = null }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  // Phones only: the assistant is a bottom sheet opened from a floating button.
  // On larger screens the CSS ignores this state and the panel is always shown.
  const [sheetOpen, setSheetOpen] = useState(false);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") setSheetOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    document.documentElement.classList.add("gg-sheet-open");
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.documentElement.classList.remove("gg-sheet-open");
    };
  }, [sheetOpen]);

  useEffect(() => {
    if (!activeSite) {
      setMessages([]);
      return;
    }
    const location = activeSite.city || activeSite.region || "Romania";
    setMessages([
      {
        role: "assistant",
        content: `Connected to ${activeSite.name} (${location}). How can I help you?`,
        metrics: null,
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the site changes, not on every new object
  }, [activeSite?.id]);

  useEffect(() => {
    // scroll only the message list, never the page
    const body = bodyRef.current;
    body?.scrollTo({ top: body.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

  async function handleSend(textToSend) {
    const trimmed = textToSend.trim();
    if (!trimmed || !activeSite || isSending) return;

    const userMessage = { role: "user", content: trimmed };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setIsSending(true);

    const apiHistory = updatedMessages
      .slice(1, -1)
      .map(({ role, content }) => ({ role, content }));

    try {
      const response = await sendSiteChatMessage(activeSite.id, {
        message: trimmed,
        activeYear,
        history: apiHistory,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response.reply,
          metrics: response.referenced_metrics,
          provider: response.provider_used,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Telemetry query error: ${error.message}. Make sure the FastAPI backend is running on port 8000.`,
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    handleSend(input);
  }

  return (
    <>
    <button
      type="button"
      className="gg-assistant-fab"
      aria-controls="gg-site-assistant"
      aria-expanded={sheetOpen}
      onClick={() => setSheetOpen(true)}
    >
      <span className="gg-dot" aria-hidden="true" />
      Ask analyst
    </button>
    {sheetOpen && <div className="gg-assistant-backdrop" onClick={() => setSheetOpen(false)} aria-hidden="true" />}
    <aside
      id="gg-site-assistant"
      className={`gg-card gg-assistant${sheetOpen ? " gg-assistant--open" : ""}`}
      aria-label="Site analyst"
    >
      <div className="gg-assistant__head">
        <div className="gg-card__head gg-assistant__title">
          <h2 className="gg-card__title">Site analyst</h2>
          {activeYear && <span className="gg-chip">Focus {activeYear}</span>}
          <button
            type="button"
            className="gg-assistant__close"
            onClick={() => setSheetOpen(false)}
            aria-label="Close site analyst"
          >
            ×
          </button>
        </div>
        <p className="gg-muted gg-truncate">
          {activeSite ? activeSite.name : "No parcel selected"}
        </p>
      </div>

      <div className="gg-assistant__body" ref={bodyRef}>
        {!activeSite ? (
          <p className="gg-muted gg-center">
            Select a parcel from the map or portfolio list to ask questions about it.
          </p>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} className={`gg-msg ${msg.role === "user" ? "gg-msg--user" : ""}`}>
              <div
                className={`gg-bubble ${
                  msg.role === "user" ? "gg-bubble--user" : msg.isError ? "gg-bubble--error" : ""
                }`}
              >
                <p className="gg-pre">{msg.content}</p>

                {msg.metrics && (
                  <div className="gg-msg__metrics">
                    {msg.metrics.ndvi_delta != null && (
                      <span className="gg-chip">
                        NDVI {Number(msg.metrics.ndvi_delta) >= 0 ? "+" : ""}
                        {Number(msg.metrics.ndvi_delta).toFixed(2)}
                      </span>
                    )}
                    {msg.metrics.sar_vv_delta_db != null && (
                      <span className="gg-chip">
                        VV {Number(msg.metrics.sar_vv_delta_db) >= 0 ? "+" : ""}
                        {Number(msg.metrics.sar_vv_delta_db).toFixed(2)} dB
                      </span>
                    )}
                    {msg.metrics.confidence_score != null && (
                      <span className="gg-chip">
                        Conf {(Number(msg.metrics.confidence_score) * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                )}
              </div>
              {msg.provider && (
                <span className="gg-provider gg-msg__provider">{formatAiProvider(msg.provider)}</span>
              )}
            </div>
          ))
        )}

        {isSending && (
          <p className="gg-muted gg-typing">
            <span className="gg-dot gg-dot--amber gg-typing__dot" />
            Analysing…
          </p>
        )}
      </div>

      <div className="gg-assistant__foot">
        {activeSite && messages.length <= 2 && (
          <div className="gg-suggestions">
            <p className="gg-label">Suggested</p>
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button key={idx} type="button" disabled={isSending} onClick={() => handleSend(prompt)} className="gg-suggest">
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="gg-ask">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!activeSite || isSending}
            placeholder={activeSite ? "Ask about NDVI, SAR radar, or history…" : "Select a site first…"}
          />
          <button type="submit" className="gg-btn gg-btn--primary" disabled={!activeSite || !input.trim() || isSending}>
            Ask
          </button>
        </form>
      </div>
    </aside>
    </>
  );
}
