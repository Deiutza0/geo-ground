import { useEffect, useState } from "react";
import { AUTHORITIES } from "../../api/enterpriseMock.js";
import { fetchAuthorityThread, sendAuthorityMessage } from "../../api/enterpriseApi.js";

export default function AuthorityChannelTab({ site, presetAuthority, onPresetUsed }) {
  const [authorityId, setAuthorityId] = useState(presetAuthority || AUTHORITIES[0].id);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [thread, setThread] = useState({ siteId: null, items: [] });
  const loading = thread.siteId !== site.id;

  useEffect(() => {
    let alive = true;
    fetchAuthorityThread(site.id).then((items) => {
      if (alive) setThread({ siteId: site.id, items: Array.isArray(items) ? items : [] });
    });
    return () => {
      alive = false;
    };
  }, [site.id]);

  useEffect(() => {
    if (presetAuthority) {
      setAuthorityId(presetAuthority);
      onPresetUsed?.();
    }
  }, [presetAuthority, onPresetUsed]);

  const authority = AUTHORITIES.find((a) => a.id === authorityId) || AUTHORITIES[0];

  function applyTemplate(text) {
    setSubject(text);
    setBody(
      `Regarding parcel "${site.name}" (${site.region || "Romania"}).\n\nWe kindly request: ${text}.\n\nBest regards,`
    );
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!subject.trim() || !body.trim() || sending) return;
    setSending(true);
    try {
      const msg = await sendAuthorityMessage(site.id, {
        authority_id: authority.id,
        authority_name: authority.name,
        subject: subject.trim(),
        body: body.trim(),
      });
      setThread((prev) => ({ ...prev, items: [msg, ...prev.items] }));
      setSubject("");
      setBody("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <form
        onSubmit={handleSend}
        className="space-y-3 rounded-lg border border-border-subtle bg-surface-elevated p-4"
      >
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          New request
        </h3>

        <label className="block text-xs text-text-muted">
          Authority
          <select
            value={authorityId}
            onChange={(e) => setAuthorityId(e.target.value)}
            className="mt-1 w-full rounded border border-border-subtle bg-surface-base px-2 py-2 text-xs text-text-primary"
          >
            {AUTHORITIES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap gap-1.5">
          {authority.templates.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => applyTemplate(t)}
              className="rounded border border-border-subtle bg-surface-base px-2 py-1 text-[11px] text-text-secondary transition hover:border-accent-amber hover:text-accent-amber"
            >
              {t}
            </button>
          ))}
        </div>

        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="w-full rounded border border-border-subtle bg-surface-base px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-amber focus:outline-none"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={6}
          placeholder="Message"
          className="w-full rounded border border-border-subtle bg-surface-base px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-amber focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !subject.trim() || !body.trim()}
          className="rounded-lg border border-accent-amber bg-surface-elevated px-4 py-2 text-xs font-bold text-accent-amber transition hover:bg-accent-amber hover:text-slate-950 disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send request"}
        </button>
      </form>

      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Conversation history
        </h3>
        <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto">
          {loading ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : thread.items.length === 0 ? (
            <p className="text-xs text-text-muted">No requests sent for this parcel yet.</p>
          ) : (
            thread.items.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-border-subtle bg-surface-base p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-text-primary">{m.subject}</p>
                  <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                    {m.status || "sent"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  To: {m.authority_name || m.authority_id} •{" "}
                  {m.created_at ? new Date(m.created_at).toLocaleString() : ""}
                </p>
                <p className="mt-2 whitespace-pre-line text-text-secondary">{m.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
