import { getContentSectionSlots } from "../content-sections-config";
import type { Env } from "../env";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import { deleteUnreferencedKeys } from "./media-store";
import { asRecord, arrayValue, mediaKey } from "./validation";

const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

interface MediaTypeInfo {
  kind: "image" | "video";
  extension: string;
  maxBytes: number;
}

const MEDIA_TYPES: Record<string, MediaTypeInfo> = {
  "image/jpeg": { kind: "image", extension: "jpg", maxBytes: IMAGE_MAX_BYTES },
  "image/png": { kind: "image", extension: "png", maxBytes: IMAGE_MAX_BYTES },
  "image/webp": { kind: "image", extension: "webp", maxBytes: IMAGE_MAX_BYTES },
  "image/avif": { kind: "image", extension: "avif", maxBytes: IMAGE_MAX_BYTES },
  "image/gif": { kind: "image", extension: "gif", maxBytes: IMAGE_MAX_BYTES },
  "video/mp4": { kind: "video", extension: "mp4", maxBytes: VIDEO_MAX_BYTES },
  "video/webm": { kind: "video", extension: "webm", maxBytes: VIDEO_MAX_BYTES },
};

const decoder = new TextDecoder();

function startsWith(prefix: Uint8Array, bytes: number[]) {
  if (prefix.length < bytes.length) {
    return false;
  }

  return bytes.every((byte, index) => prefix[index] === byte);
}

function ascii(bytes: Uint8Array, start: number, length: number) {
  return decoder.decode(bytes.slice(start, start + length));
}

function detectContentType(prefix: Uint8Array) {
  if (startsWith(prefix, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }

  if (startsWith(prefix, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }

  if (startsWith(prefix, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
      startsWith(prefix, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])) {
    return "image/gif";
  }

  if (ascii(prefix, 0, 4) === "RIFF" && ascii(prefix, 8, 4) === "WEBP") {
    return "image/webp";
  }

  if (ascii(prefix, 4, 4) === "ftyp") {
    const brands = ascii(prefix, 8, 24);
    if (brands.includes("avif") || brands.includes("avis")) {
      return "image/avif";
    }
    return "video/mp4";
  }

  if (startsWith(prefix, [0x1a, 0x45, 0xdf, 0xa3])) {
    return "video/webm";
  }

  return null;
}

async function readPrefix(stream: ReadableStream<Uint8Array>, length: number) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < length) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      chunks.push(value);
      total += value.length;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }

  const output = new Uint8Array(Math.min(total, length));
  let offset = 0;

  for (const chunk of chunks) {
    const remaining = output.length - offset;
    if (remaining <= 0) {
      break;
    }
    const slice = chunk.length > remaining ? chunk.slice(0, remaining) : chunk;
    output.set(slice, offset);
    offset += slice.length;
  }

  return output;
}

export interface UploadedObject {
  key: string;
  contentType: string;
  size: number;
  kind: "image" | "video";
}

export async function uploadMediaObject(
  request: Request,
  env: Env,
  keyPrefix: string | ((kind: "image" | "video") => string),
  allowVideo: boolean,
): Promise<UploadedObject> {
  const contentType = (request.headers.get("Content-Type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const info = MEDIA_TYPES[contentType];

  if (!info || (!allowVideo && info.kind === "video")) {
    throw new HttpError(415, "Formato de archivo no permitido");
  }

  const contentLengthHeader = request.headers.get("Content-Length");

  if (!contentLengthHeader) {
    throw new HttpError(400, "Falta el tamaño del archivo");
  }

  const contentLength = Number(contentLengthHeader);

  if (!Number.isSafeInteger(contentLength) || contentLength <= 0) {
    throw new HttpError(400, "Tamaño de archivo inválido");
  }

  if (contentLength > info.maxBytes) {
    const limitMb = Math.round(info.maxBytes / (1024 * 1024));
    throw new HttpError(413, `El archivo supera el máximo de ${limitMb} MB`);
  }

  if (!request.body) {
    throw new HttpError(400, "No se recibió ningún archivo");
  }

  const [probeStream, uploadStream] = request.body.tee();
  let prefix: Uint8Array;

  try {
    prefix = await readPrefix(probeStream, 32);
  } catch {
    await uploadStream.cancel().catch(() => undefined);
    throw new HttpError(400, "No se pudo leer el archivo");
  }

  const detected = detectContentType(prefix);

  if (detected !== contentType) {
    await uploadStream.cancel().catch(() => undefined);
    throw new HttpError(415, "El contenido del archivo no coincide con su formato");
  }

  const resolvedPrefix =
    typeof keyPrefix === "function" ? keyPrefix(info.kind) : keyPrefix;
  const key = `${resolvedPrefix}/${crypto.randomUUID()}.${info.extension}`;
  let object: R2Object;

  try {
    object = await env.MEDIA.put(key, uploadStream, {
      httpMetadata: { contentType },
    });
  } catch {
    throw new HttpError(500, "No se pudo guardar el archivo");
  }

  if (object.size !== contentLength) {
    await env.MEDIA.delete(key).catch(() => undefined);
    throw new HttpError(400, "El archivo recibido está incompleto");
  }

  return {
    key,
    contentType,
    size: contentLength,
    kind: info.kind,
  };
}

export async function handleAdminMediaUpload(
  request: Request,
  env: Env,
  url: URL,
) {
  const scope = url.searchParams.get("scope");

  if (scope === "home") {
    const section = url.searchParams.get("section");

    if (!section || !["hero", "about", "services"].includes(section)) {
      throw new HttpError(400, "Sección de medio inválida");
    }

    const uploaded = await uploadMediaObject(
      request,
      env,
      `home/${section}`,
      false,
    );

    return jsonResponse(
      {
        key: uploaded.key,
        url: `${url.origin}/api/media?key=${encodeURIComponent(uploaded.key)}`,
        mediaType: uploaded.kind,
        contentType: uploaded.contentType,
        size: uploaded.size,
      },
      201,
    );
  }

  if (scope === "sections") {
    const pageKey = url.searchParams.get("page") ?? "";

    if (!getContentSectionSlots(pageKey)) {
      throw new HttpError(400, "Página de medio inválida");
    }

    const uploaded = await uploadMediaObject(
      request,
      env,
      `sections/${pageKey}`,
      false,
    );

    return jsonResponse(
      {
        key: uploaded.key,
        url: `${url.origin}/api/admin/media?key=${encodeURIComponent(
          uploaded.key,
        )}`,
        mediaType: uploaded.kind,
        contentType: uploaded.contentType,
        size: uploaded.size,
      },
      201,
    );
  }

  throw new HttpError(400, "Alcance de medio inválido");
}

export async function handleAdminMediaPreviewByKey(env: Env, key: string) {
  const normalizedKey = mediaKey(key, "La clave", {
    prefixes: ["sections/"],
  });

  if (!normalizedKey) {
    throw new HttpError(400, "La clave es obligatoria");
  }

  const object = await env.MEDIA.get(normalizedKey);

  if (!object) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);

  if (!headers.get("Content-Type")) {
    headers.set("Content-Type", "image/jpeg");
  }

  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "private, no-store");
  headers.set("Content-Length", String(object.size));
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(object.body, { headers });
}

export async function handleCleanupMedia(request: Request, env: Env) {
  const body = asRecord(await readJsonBody(request, 32_000));
  const keys = arrayValue(body.keys, "Las claves", 50).map((key, index) =>
    mediaKey(key, `La clave ${index + 1}`, {
      prefixes: ["home/", "works/", "gallery/", "sections/"],
    }) as string,
  );
  const deleted = await deleteUnreferencedKeys(env, keys);
  return jsonResponse({ deleted });
}

export async function handleAdminMediaPreview(
  env: Env,
  mediaId: string,
) {
  const media = await env.DB.prepare(
    "SELECT object_key, media_type FROM work_media WHERE id = ?",
  )
    .bind(mediaId)
    .first<{ object_key: string; media_type: string }>();

  if (!media) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const object = await env.MEDIA.get(media.object_key);

  if (!object) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);

  if (!headers.get("Content-Type")) {
    headers.set(
      "Content-Type",
      media.media_type === "video" ? "video/mp4" : "image/jpeg",
    );
  }

  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(object.body, { headers });
}

