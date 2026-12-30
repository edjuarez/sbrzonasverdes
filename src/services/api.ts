const PRODUCTION_API_URL =
  "https://sbr-zonas-verdes-api.sbrzonasverdes-admin.workers.dev";
const DEVELOPMENT_API_URL = "http://localhost:8787";

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

export const API_URL = trimTrailingSlash(
  import.meta.env.DEV ? DEVELOPMENT_API_URL : PRODUCTION_API_URL,
);

export function apiUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${API_URL}${normalizedPath}`;
}
