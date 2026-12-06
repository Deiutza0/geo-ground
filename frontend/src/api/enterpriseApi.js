import { apiGet, apiPost, apiRequest } from "./client.js";
import {
  buildMockLandRegistry,
  readStore,
  writeStore,
  DEFAULT_TEAM,
} from "./enterpriseMock.js";

// Fiecare funcție încearcă backend-ul și cade pe mock, ca restul aplicației.

export function fetchLandRegistry(site) {
  return apiGet(`/sites/${site.id}/land-registry`).catch((err) => {
    console.warn("Using mock land registry:", err.message);
    return buildMockLandRegistry(site);
  });
}

// ---- Canal de comunicare cu autoritățile ----
const threadKey = (siteId) => `geoground-authority-thread-${siteId}`;

export function fetchAuthorityThread(siteId) {
  return apiGet(`/sites/${siteId}/authority-messages`).catch(() =>
    readStore(threadKey(siteId), [])
  );
}

export function sendAuthorityMessage(siteId, { authority_id, authority_name, subject, body }) {
  return apiPost(`/sites/${siteId}/authority-messages`, { authority_id, subject, body }).catch(
    (err) => {
      console.warn("Using local authority thread:", err.message);
      const thread = readStore(threadKey(siteId), []);
      const message = {
        id: `m-${Date.now()}`,
        authority_id,
        authority_name,
        subject,
        body,
        status: "draft (not sent – backend offline)",
        created_at: new Date().toISOString(),
      };
      const next = [message, ...thread];
      writeStore(threadKey(siteId), next);
      return message;
    }
  );
}

// ---- Echipă ----
const TEAM_KEY = "geoground-enterprise-team";

export function fetchTeam() {
  return apiGet("/enterprise/team").catch(() => readStore(TEAM_KEY, DEFAULT_TEAM));
}

export function inviteMember({ email, role }) {
  return apiPost("/enterprise/team/invitations", { email, role }).catch(() => {
    const team = readStore(TEAM_KEY, DEFAULT_TEAM);
    const member = {
      id: `u-${Date.now()}`,
      name: email.split("@")[0],
      email,
      role,
      status: "invited",
    };
    writeStore(TEAM_KEY, [...team, member]);
    return member;
  });
}

export function updateMemberRole(id, role) {
  return apiRequest(`/enterprise/team/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  }).catch(() => {
    const team = readStore(TEAM_KEY, DEFAULT_TEAM).map((m) => (m.id === id ? { ...m, role } : m));
    writeStore(TEAM_KEY, team);
    return team.find((m) => m.id === id);
  });
}

export function removeMember(id) {
  return apiRequest(`/enterprise/team/${id}`, { method: "DELETE" }).catch(() => {
    const team = readStore(TEAM_KEY, DEFAULT_TEAM).filter((m) => m.id !== id);
    writeStore(TEAM_KEY, team);
    return { id };
  });
}
