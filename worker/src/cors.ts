const PRODUCTION_ORIGIN = "https://sbr-zonas-verdes.pages.dev";
const PREVIEW_HOST_PATTERN =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.sbr-zonas-verdes\.pages\.dev$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function parseOrigin(origin: string | null) {
  if (!origin) {
    return null;
  }

  try {
    const url = new URL(origin);

    return url.origin === origin ? url : null;
  } catch {
    return null;
  }
}

export function isAllowedOrigin(origin: string | null) {
  const url = parseOrigin(origin);

  if (!url) {
    return false;
  }

  if (url.protocol === "https:" && url.origin === PRODUCTION_ORIGIN) {
    return true;
  }

  if (
    url.protocol === "https:" &&
    url.port === "" &&
    PREVIEW_HOST_PATTERN.test(url.hostname)
  ) {
    return true;
  }

  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    LOCAL_HOSTS.has(url.hostname)
  );
}

interface CorsOptions {
  credentials?: boolean;
  methods?: string;
  allowHeaders?: string;
}

function appendVaryOrigin(headers: Headers) {
  const current = headers.get("Vary");

  if (!current) {
    headers.set("Vary", "Origin");
    return;
  }

  const values = current.split(",").map((value) => value.trim().toLowerCase());

  if (!values.includes("origin")) {
    headers.set("Vary", `${current}, Origin`);
  }
}

export function withCors(
  response: Response,
  origin: string | null,
  options: CorsOptions = {},
) {
  const headers = new Headers(response.headers);

  appendVaryOrigin(headers);

  if (origin && isAllowedOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);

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
