const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
const apiBaseUrl = import.meta.env.DEV ? "" : configuredApiBaseUrl;

if (configuredApiBaseUrl && !/^https?:\/\//i.test(configuredApiBaseUrl)) {
  throw new Error("VITE_API_BASE_URL must start with http:// or https://.");
}

export function apiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function apiFetch(path, options) {
  return fetch(apiUrl(path), options);
}
