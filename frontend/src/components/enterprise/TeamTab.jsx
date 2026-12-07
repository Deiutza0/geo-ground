import { useEffect, useState } from "react";
import {
  fetchTeam,
  inviteMember,
  updateMemberRole,
  removeMember,
} from "../../api/enterpriseApi.js";

const ROLES = ["owner", "admin", "analyst", "viewer"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TeamTab() {
  const [team, setTeam] = useState(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("analyst");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetchTeam().then((data) => {
      if (alive) setTeam(Array.isArray(data) ? data : []);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function handleInvite(e) {
    e.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    const member = await inviteMember({ email: email.trim(), role });
    setTeam((prev) => [...(prev || []), member]);
    setEmail("");
  }

  async function handleRole(id, nextRole) {
    await updateMemberRole(id, nextRole);
    setTeam((prev) => prev.map((m) => (m.id === id ? { ...m, role: nextRole } : m)));
  }

  async function handleRemove(id) {
    await removeMember(id);
    setTeam((prev) => prev.filter((m) => m.id !== id));
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleInvite}
        className="flex flex-wrap items-end gap-2 rounded-lg border border-border-subtle bg-surface-elevated p-4"
      >
        <label className="flex-1 text-xs text-text-muted">
          Invite by email
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="mt-1 w-full rounded border border-border-subtle bg-surface-base px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-amber focus:outline-none"
          />
        </label>
        <label className="text-xs text-text-muted">
          Role
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1 block rounded border border-border-subtle bg-surface-base px-2 py-2 text-xs text-text-primary"
          >
            {ROLES.filter((r) => r !== "owner").map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-lg border border-accent-amber bg-surface-elevated px-4 py-2 text-xs font-bold text-accent-amber transition hover:bg-accent-amber hover:text-slate-950"
        >
          Send invitation
        </button>
        {error && <p className="w-full text-xs text-status-red">{error}</p>}
      </form>

      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Team members {team ? `(${team.length})` : ""}
        </h3>
        {!team ? (
          <p className="text-xs text-text-muted">Loading team...</p>
        ) : (
          <div className="gg-table-x">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle text-text-muted">
                <tr>
                  <th className="py-1.5">Name</th>
                  <th className="py-1.5">Email</th>
                  <th className="py-1.5">Role</th>
                  <th className="py-1.5">Status</th>
                  <th className="py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/40 text-text-secondary">
                {team.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 text-text-primary">{m.name}</td>
                    <td className="py-2 font-mono">{m.email}</td>
                    <td className="py-2">
                      {m.role === "owner" ? (
                        <span className="font-mono text-accent-amber">owner</span>
                      ) : (
                        <select
                          value={m.role}
                          onChange={(e) => handleRole(m.id, e.target.value)}
                          className="rounded border border-border-subtle bg-surface-base px-1.5 py-1 text-xs text-text-primary"
                        >
                          {ROLES.filter((r) => r !== "owner").map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-2">
                      <span
                        className={
                          m.status === "active" ? "text-status-green" : "text-status-amber"
                        }
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      {m.role !== "owner" && (
                        <button
                          type="button"
                          onClick={() => handleRemove(m.id)}
                          className="text-[11px] text-status-red hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
