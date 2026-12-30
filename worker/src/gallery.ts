import type { Env } from "./env";
import { HttpError, jsonResponse } from "./admin/http";

export type GalleryMediaType = "image" | "video";
export type GalleryStatus = "draft" | "published";

export interface GallerySettings {
  title: string;
  description: string;
}

export interface GalleryItemRow {
  id: string;
  title: string;
  description: string | null;
  media_type: GalleryMediaType;
  object_key: string;
  status: GalleryStatus;
  position: number;
  created_at: string;
  updated_at: string;
}

const DEFAULT_GALLERY_SETTINGS: GallerySettings = {
  title: "Galería",
  description:
    "Imágenes y videos de nuestros trabajos de mantenimiento de piscinas, jardinería y zonas verdes.",
};

export function publicGalleryMediaUrl(origin: string, itemId: string) {
  return `${origin}/api/gallery/media/${encodeURIComponent(itemId)}`;
}

export function adminGalleryMediaUrl(origin: string, itemId: string) {
  return `${origin}/api/admin/gallery/items/${encodeURIComponent(itemId)}/media`;
}

export async function readGallerySettings(env: Env): Promise<GallerySettings> {
  const row = await env.DB.prepare(
    "SELECT title, description FROM gallery_settings WHERE id = 1",
  ).first<GallerySettings>();

  return row ?? DEFAULT_GALLERY_SETTINGS;
}

export function serializePublicGalleryItem(
  origin: string,
  row: GalleryItemRow,
) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    media_type: row.media_type,
    position: row.position,
    url: publicGalleryMediaUrl(origin, row.id),
  };
}

export async function getPublishedGallery(env: Env, origin: string) {
  const settings = await readGallerySettings(env);
  const { results } = await env.DB.prepare(
    `SELECT id, title, description, media_type, object_key, status, position,
            created_at, updated_at
     FROM gallery_items
     WHERE status = 'published'
     ORDER BY position ASC, created_at ASC, id ASC`,
  ).all<GalleryItemRow>();

  return {
    ...settings,
    items: results.map((row) => serializePublicGalleryItem(origin, row)),
  };
}

export async function handleGetPublicGallery(env: Env, origin: string) {
  return jsonResponse(await getPublishedGallery(env, origin));
}

interface ParsedRange {
  start: number;
  end: number;
  offset: number;
  length: number;
}

function parseRangeHeader(header: string, size: number): ParsedRange | null {
  const match = /^bytes=(.+)$/i.exec(header.trim());

  if (!match) {
    return null;
  }

  const spec = match[1].trim();

  if (!spec || spec.includes(",")) {
    return null;
  }

  const bounds = /^(\d*)-(\d*)$/.exec(spec);

  if (!bounds) {
    return null;
  }

  const [, startText, endText] = bounds;

  if (!startText && !endText) {
    return null;
  }

  let start: number;
  let end: number;

  if (!startText) {
    const suffixLength = Number(endText);

    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size <= 0) {
      return null;
    }

    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(startText);

    if (!Number.isSafeInteger(start) || start < 0 || start >= size) {
      return null;
    }

    if (endText) {
      end = Number(endText);

      if (!Number.isSafeInteger(end) || end < start) {
        return null;
      }

      end = Math.min(end, size - 1);
    } else {
      end = size - 1;
    }
  }

  return {
    start,
    end,
    offset: start,
    length: end - start + 1,
  };
}

export async function serveGalleryMedia(
  request: Request,
  env: Env,
  objectKey: string,
  mediaType: GalleryMediaType,
  cacheControl: string,
) {
  const objectHead = await env.MEDIA.head(objectKey);

  if (!objectHead) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const headers = new Headers();
  objectHead.writeHttpMetadata(headers);

  if (!headers.get("Content-Type")) {
    headers.set(
      "Content-Type",
      mediaType === "video" ? "video/mp4" : "image/jpeg",
    );
  }

  headers.set("ETag", objectHead.httpEtag);
  headers.set("Cache-Control", cacheControl);
  headers.set("Accept-Ranges", "bytes");
  headers.set("X-Content-Type-Options", "nosniff");

  const rangeHeader = request.headers.get("Range");

  if (!rangeHeader) {
    const object = await env.MEDIA.get(objectKey);

    if (!object) {
      throw new HttpError(404, "Archivo no encontrado");
    }

    headers.set("Content-Length", String(object.size));
    return new Response(object.body, { status: 200, headers });
  }

  const range = parseRangeHeader(rangeHeader, objectHead.size);

  if (!range) {
    headers.set("Content-Range", `bytes */${objectHead.size}`);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }

  const object = await env.MEDIA.get(objectKey, {
    range: { offset: range.offset, length: range.length },
  });

  if (!object) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  headers.set(
    "Content-Range",
    `bytes ${range.start}-${range.end}/${objectHead.size}`,
  );
  headers.set("Content-Length", String(range.length));

  return new Response(object.body, { status: 206, headers });
}

export async function handleGetPublicGalleryMedia(
  request: Request,
  env: Env,
  itemId: string,
) {
  const item = await env.DB.prepare(
    `SELECT object_key, media_type
     FROM gallery_items
     WHERE id = ? AND status = 'published'`,
  )
    .bind(itemId)
    .first<{ object_key: string; media_type: GalleryMediaType }>();

  if (!item) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  return serveGalleryMedia(
    request,
    env,
    item.object_key,
    item.media_type,
    "public, max-age=3600",
  );
}
