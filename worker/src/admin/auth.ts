import {
  constantTimeEqual,
  getKdfParams,
  hashVerifier,
} from "../../../shared/admin-auth.mjs";
import type { Env } from "../env";
import {
  HttpError,
  getClientIp,
  jsonResponse,
  readJsonBody,
} from "./http";

export const SESSION_COOKIE = "sbr_admin_session";
const SESSION_VERSION = "v1";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const DUMMY_VERIFIER_HASH = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

interface AdminRow {
  username: string;
  verifier_hash: string;
  salt: string;
  kdf_version: number;
}

interface SessionRow {
  id: string;
  expires_at: number;
  username: string;
}

interface RateLimitRow {
  key: string;
  attempts: number;
  window_started_at: number;
  blocked_until: number | null;
}

export interface AdminSession {
  sessionId: string;
  sessionHash: string;
  expiresAt: number;
  username: string;
  csrfToken: string;
}

const encoder = new TextEncoder();

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function getSessionSecret(env: Env) {
  const secret = env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new HttpError(503, "La autenticación no está configurada");
  }

  return secret;
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));

  return toBase64Url(new Uint8Array(signature));
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toBase64Url(new Uint8Array(digest));
}

function randomToken() {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

function isLocalRequest(request: Request) {
  const { hostname } = new URL(request.url);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function cookieAttributes(request: Request) {
  const local = isLocalRequest(request);
  const secure = !local || new URL(request.url).protocol === "https:";

  return [
    "Path=/api/admin",
    "HttpOnly",
    local ? "SameSite=Lax" : "SameSite=None",
    ...(secure ? ["Secure"] : []),
  ];
}

function buildSessionCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number,
) {
  return [
    `${SESSION_COOKIE}=${token}`,
    ...cookieAttributes(request),
    `Max-Age=${maxAgeSeconds}`,
  ].join("; ");
}

function buildExpiredSessionCookie(request: Request) {
  return [
    `${SESSION_COOKIE}=`,
    ...cookieAttributes(request),
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ].join("; ");
}

function readCookie(request: Request, name: string) {
  const header = request.headers.get("Cookie");

  if (!header) {
    return null;
  }

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");

    if (separator === -1) {
      continue;
    }

    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }

  return null;
}

async function createSession(env: Env) {
  const secret = getSessionSecret(env);
  const sessionId = randomToken();
  const signature = await hmac(secret, `session:${SESSION_VERSION}:${sessionId}`);
  const token = `${SESSION_VERSION}.${sessionId}.${signature}`;
  const sessionHash = await sha256(`session:${SESSION_VERSION}:${sessionId}`);
  const csrfToken = await hmac(secret, `csrf:${SESSION_VERSION}:${sessionId}`);
  const createdAt = nowSeconds();
  const expiresAt = createdAt + SESSION_TTL_SECONDS;

  await env.DB.batch([
    env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(createdAt),
    env.DB.prepare(
      `INSERT INTO admin_sessions (id, admin_id, expires_at, created_at)
       VALUES (?, 1, ?, ?)`,
    ).bind(sessionHash, expiresAt, createdAt),
  ]);

  return { token, csrfToken, expiresAt };
}

async function getSessionFromRequest(
  request: Request,
  env: Env,
): Promise<AdminSession | null> {
  const token = readCookie(request, SESSION_COOKIE);

  if (!token) {
    return null;
  }

  const parts = token.split(".");

  if (parts.length !== 3 || parts[0] !== SESSION_VERSION) {
    return null;
  }

  const [, sessionId, signature] = parts;

  if (!/^[A-Za-z0-9_-]{43}$/.test(sessionId) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) {
    return null;
  }

  const secret = getSessionSecret(env);
  const expectedSignature = await hmac(
    secret,
    `session:${SESSION_VERSION}:${sessionId}`,
  );

  if (!constantTimeEqual(signature, expectedSignature)) {
    return null;
  }

  const sessionHash = await sha256(`session:${SESSION_VERSION}:${sessionId}`);
  const now = nowSeconds();
  const session = await env.DB.prepare(
    `SELECT s.id, s.expires_at, u.username
     FROM admin_sessions s
     INNER JOIN admin_users u ON u.id = s.admin_id
     WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(sessionHash, now)
    .first<SessionRow>();

  if (!session) {
    return null;
  }

  const csrfToken = await hmac(secret, `csrf:${SESSION_VERSION}:${sessionId}`);

  return {
    sessionId,
    sessionHash,
    expiresAt: session.expires_at,
    username: session.username,
    csrfToken,
  };
}

export async function requireAdminSession(
  request: Request,
  env: Env,
  requireCsrf: boolean,
): Promise<AdminSession> {
  const session = await getSessionFromRequest(request, env);

  if (!session) {
    throw new HttpError(401, "Sesión no válida o expirada", {
      "Set-Cookie": buildExpiredSessionCookie(request),
    });
  }

  if (requireCsrf) {
    const provided = request.headers.get("X-CSRF-Token") ?? "";

    if (!constantTimeEqual(provided, session.csrfToken)) {
      throw new HttpError(403, "Token de seguridad inválido");
    }
  }

  return session;
}

function normalizeUsername(value: unknown) {
  if (typeof value !== "string") {
    throw new HttpError(400, "Usuario inválido");
  }

  const username = value.trim().toLowerCase();

  if (!/^[a-z0-9._-]{3,64}$/.test(username)) {
    throw new HttpError(400, "Usuario inválido");
  }

  return username;
}

async function rateLimitKey(secret: string, type: string, value: string) {
  return hmac(secret, `rate-limit:${type}:${value}`);
}

async function getRateLimitRows(env: Env, keys: string[]) {
  const { results } = await env.DB.prepare(
    `SELECT key, attempts, window_started_at, blocked_until
     FROM auth_rate_limits
     WHERE key IN (?, ?)`,
  )
    .bind(keys[0], keys[1])
    .all<RateLimitRow>();

  return results;
}

async function assertNotRateLimited(env: Env, keys: string[]) {
  const now = nowSeconds();
  const rows = await getRateLimitRows(env, keys);

  for (const row of rows) {
    if (row.blocked_until && row.blocked_until > now) {
      const retryAfter = row.blocked_until - now;
      throw new HttpError(429, "Demasiados intentos. Intentá nuevamente más tarde.", {
        "Retry-After": String(retryAfter),
      });
    }

    if (
      row.attempts >= RATE_LIMIT_MAX_ATTEMPTS &&
      row.window_started_at + RATE_LIMIT_WINDOW_SECONDS > now
    ) {
      const retryAfter = row.window_started_at + RATE_LIMIT_WINDOW_SECONDS - now;
      throw new HttpError(429, "Demasiados intentos. Intentá nuevamente más tarde.", {
        "Retry-After": String(retryAfter),
      });
    }
  }
}

async function recordFailedLogin(env: Env, keys: string[]) {
  const now = nowSeconds();
  const rows = await getRateLimitRows(env, keys);
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const statements = keys.map((key) => {
    const row = byKey.get(key);
    const expired =
      !row ||
      row.window_started_at + RATE_LIMIT_WINDOW_SECONDS <= now ||
      (row.blocked_until !== null && row.blocked_until <= now);
    const attempts = expired ? 1 : row.attempts + 1;
    const windowStartedAt = expired ? now : row.window_started_at;
    const blockedUntil =
      attempts >= RATE_LIMIT_MAX_ATTEMPTS
        ? now + RATE_LIMIT_WINDOW_SECONDS
        : null;

    return env.DB.prepare(
      `INSERT INTO auth_rate_limits
         (key, attempts, window_started_at, blocked_until, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         attempts = excluded.attempts,
         window_started_at = excluded.window_started_at,
         blocked_until = excluded.blocked_until,
         updated_at = excluded.updated_at`,
    ).bind(key, attempts, windowStartedAt, blockedUntil, now);
  });

  await env.DB.batch(statements);
}

async function clearRateLimits(env: Env, keys: string[]) {
  await env.DB.batch(
    keys.map((key) =>
      env.DB.prepare("DELETE FROM auth_rate_limits WHERE key = ?").bind(key),
    ),
  );
}

export async function handleAuthConfig(_request: Request, env: Env) {
  const admin = await env.DB.prepare(
    "SELECT username, verifier_hash, salt, kdf_version FROM admin_users WHERE id = 1",
  ).first<AdminRow>();

  if (!admin) {
    throw new HttpError(404, "El administrador aún no está configurado");
  }

  let kdf;

  try {
    kdf = getKdfParams(admin.kdf_version);
  } catch {
    throw new HttpError(500, "No se pudo iniciar sesión");
  }

  return jsonResponse({ salt: admin.salt, kdf });
}

export async function handleLogin(request: Request, env: Env) {
  const secret = getSessionSecret(env);
  const body = await readJsonBody(request, 16_000);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Solicitud inválida");
  }

  const payload = body as Record<string, unknown>;
  const username = normalizeUsername(payload.username);
  const verifier = payload.verifier;

  if (typeof verifier !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(verifier)) {
    throw new HttpError(400, "Solicitud inválida");
  }

  const ipKey = await rateLimitKey(secret, "ip", getClientIp(request));
  const userKey = await rateLimitKey(secret, "user", username);
  const keys = [ipKey, userKey];

  await assertNotRateLimited(env, keys);

  const admin = await env.DB.prepare(
    "SELECT username, verifier_hash, salt, kdf_version FROM admin_users WHERE id = 1",
  ).first<AdminRow>();
  const verifierHash = await hashVerifier(verifier);
  const storedHash = admin?.verifier_hash ?? DUMMY_VERIFIER_HASH;
  const valid =
    constantTimeEqual(verifierHash, storedHash) &&
    admin?.username === username;

  if (!valid) {
    await recordFailedLogin(env, keys);
    await cleanupOldRateLimits(env);
    throw new HttpError(401, "Usuario o contraseña incorrectos");
  }

  await clearRateLimits(env, keys);
  await cleanupOldRateLimits(env);
  const session = await createSession(env);

  return jsonResponse(
    {
      user: { username: admin.username },
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
    },
    200,
    {
      "Set-Cookie": buildSessionCookie(request, session.token, SESSION_TTL_SECONDS),
    },
  );
}

async function cleanupOldRateLimits(env: Env) {
  const cutoff = nowSeconds() - 24 * 60 * 60;

  try {
    await env.DB.prepare("DELETE FROM auth_rate_limits WHERE updated_at < ?")
      .bind(cutoff)
      .run();
  } catch (error) {
    console.error(
      "Rate limit cleanup failed:",
      error instanceof Error ? error.message : "unknown error",
    );
  }
}

export async function handleLogout(
  request: Request,
  env: Env,
  session: AdminSession,
) {
  await env.DB.prepare("DELETE FROM admin_sessions WHERE id = ?")
    .bind(session.sessionHash)
    .run();

  return new Response(null, {
    status: 204,
    headers: {
      "Set-Cookie": buildExpiredSessionCookie(request),
    },
  });
}

export function handleSession(session: AdminSession) {
  return jsonResponse({
    user: { username: session.username },
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
  });
}
