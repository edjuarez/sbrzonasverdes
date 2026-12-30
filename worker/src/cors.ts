import type { Env } from "./env";

export const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://914173b7.sbr-zonas-verdes.pages.dev",
  "https://sbr-zonas-verdes.pages.dev",
  "https://408e927d.sbr-zonas-verdes.pages.dev",
  "https://84bc5ee1.sbr-zonas-verdes.pages.dev",
  "https://154a0e79.sbr-zonas-verdes.pages.dev"
];

export function getAllowedOrigins(env: Env) {
  if (!env.ALLOWED_ORIGINS) {
    return DEFAULT_ALLOWED_ORIGINS;
  }

  const origins = env.ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  return origins.length > 0 ? origins : DEFAULT_ALLOWED_ORIGINS;
}

export function isAllowedOrigin(origin: string | null, env: Env) {
  return Boolean(origin && getAllowedOrigins(env).includes(origin));
}

interface CorsOptions {
  credentials?: boolean;
  methods?: string;
  allowHeaders?: string;
}

export function withCors(
  response: Response,
  origin: string | null,
  env: Env,
  options: CorsOptions = {},
) {
  const headers = new Headers(response.headers);

  if (isAllowedOrigin(origin, env) && origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");

    if (options.credentials) {
      headers.set("Access-Control-Allow-Credentials", "true");
    }

    headers.set("Access-Control-Allow-Methods", options.methods ?? "GET, OPTIONS");
    headers.set(
      "Access-Control-Allow-Headers",
      options.allowHeaders ?? "Content-Type",
    );
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
