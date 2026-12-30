export class HttpError extends Error {
  status: number;
  headers?: HeadersInit;

  constructor(status: number, message: string, headers?: HeadersInit) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.headers = headers;
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  headersInit?: HeadersInit,
) {
  const headers = new Headers(headersInit);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

export async function readJsonBody(request: Request, maxBytes = 200_000) {
  const contentType = request.headers.get("Content-Type") ?? "";

  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "El contenido debe ser JSON");
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? "0");

  if (contentLength > maxBytes) {
    throw new HttpError(413, "La solicitud es demasiado grande");
  }

  const text = await request.text();

  if (text.length > maxBytes) {
    throw new HttpError(413, "La solicitud es demasiado grande");
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

export function getClientIp(request: Request) {
  return request.headers.get("CF-Connecting-IP") ?? "local";
}

export function getOrigin(request: Request) {
  return request.headers.get("Origin");
}
