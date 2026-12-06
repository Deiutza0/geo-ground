import { API_BASE_URL } from "../config/apiConfig.js";

const API_PREFIX = "/api/v1";
const trimmedUrl = API_BASE_URL.trim().replace(/\/+$/, "");
const BASE_URL = trimmedUrl.endsWith(API_PREFIX) ? trimmedUrl : `${trimmedUrl}${API_PREFIX}`;

export async function apiRequest(path, options = {}) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${BASE_URL}${cleanPath}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status} on ${cleanPath}: ${text}`);
  }

  return response.json();
}

export function apiGet(path) {
  return apiRequest(path, { method: "GET" });
}

export function apiPost(path, body) {
  return apiRequest(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}