import { HttpError, jsonResponse } from "./admin/http";
import { isAllowedContentSectionSlot } from "./content-sections-config";
import type { Env } from "./env";

export type ContentSectionMediaPosition = "left" | "right";
export type ContentSectionTextAlignment = "left" | "center";
export type ContentSectionPresentation = "plain" | "surface";
export type ContentSectionStatus = "draft" | "published";

export interface ContentSectionRow {
  id: string;
  page_key: string;
  slot_key: string;
  title: string;
  description: string;
  object_key: string | null;
  image_alt: string | null;
  media_position: ContentSectionMediaPosition;
  text_alignment: ContentSectionTextAlignment;
  presentation: ContentSectionPresentation;
  status: ContentSectionStatus;
  position: number;
  created_at: string;
  updated_at: string;
}

export function publicContentSectionMediaUrl(
  origin: string,
  sectionId: string,
  version: string,
) {
  return `${origin}/api/content-sections/media/${encodeURIComponent(
    sectionId,
  )}?v=${encodeURIComponent(version)}`;
}

export function serializePublicContentSection(
  origin: string,
  row: ContentSectionRow,
) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image_url: row.object_key
      ? publicContentSectionMediaUrl(origin, row.id, row.updated_at)
      : null,
    image_alt: row.image_alt,
    media_position: row.media_position,
    text_alignment: row.text_alignment,
    presentation: row.presentation,
    position: row.position,
  };
}

export async function getPublishedContentSections(
  env: Env,
  origin: string,
  pageKey: string,
  slotKey: string,
) {
  if (!pageKey || !slotKey || !isAllowedContentSectionSlot(pageKey, slotKey)) {
    throw new HttpError(400, "Punto de inserción inválido");
  }

  const { results } = await env.DB.prepare(
    `SELECT id, page_key, slot_key, title, description, object_key, image_alt,
            media_position, text_alignment, presentation, status, position,
            created_at, updated_at
     FROM content_sections
     WHERE page_key = ? AND slot_key = ? AND status = 'published'
     ORDER BY position ASC, created_at ASC, id ASC`,
  )
    .bind(pageKey, slotKey)
    .all<ContentSectionRow>();

  return results.map((row) => serializePublicContentSection(origin, row));
}

export async function handleGetPublicContentSections(
  env: Env,
  origin: string,
  pageKey: string,
  slotKey: string,
) {
  return jsonResponse(
    await getPublishedContentSections(env, origin, pageKey, slotKey),
  );
}

export async function handleGetPublicContentSectionMedia(
  request: Request,
  env: Env,
  sectionId: string,
) {
  const section = await env.DB.prepare(
    `SELECT object_key
     FROM content_sections
     WHERE id = ? AND status = 'published'`,
  )
    .bind(sectionId)
    .first<{ object_key: string | null }>();

  if (!section?.object_key) {
    throw new HttpError(404, "Imagen no encontrada");
  }

  const object = await env.MEDIA.get(section.object_key);

  if (!object) {
    throw new HttpError(404, "Imagen no encontrada");
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);

  if (!headers.get("Content-Type")) {
    headers.set("Content-Type", "image/jpeg");
  }

  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=3600");
  headers.set("Content-Length", String(object.size));
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(request.method === "HEAD" ? null : object.body, {
    status: 200,
    headers,
  });
}
