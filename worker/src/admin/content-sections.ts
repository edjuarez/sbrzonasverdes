import {
  getContentSectionSlots,
  isAllowedContentSectionSlot,
} from "../content-sections-config";
import type {
  ContentSectionMediaPosition,
  ContentSectionPresentation,
  ContentSectionRow,
  ContentSectionStatus,
  ContentSectionTextAlignment,
} from "../content-sections";
import type { Env } from "../env";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import { deleteUnreferencedKeys } from "./media-store";
import {
  asRecord,
  assertMediaExists,
  mediaKey,
  optionalString,
  requiredString,
} from "./validation";

function adminSectionMediaUrl(origin: string, key: string) {
  return `${origin}/api/admin/media?key=${encodeURIComponent(key)}`;
}

function serializeAdminContentSection(origin: string, row: ContentSectionRow) {
  return {
    id: row.id,
    page_key: row.page_key,
    slot_key: row.slot_key,
    title: row.title,
    description: row.description,
    image_key: row.object_key,
    image_url: row.object_key
      ? adminSectionMediaUrl(origin, row.object_key)
      : null,
    image_alt: row.image_alt,
    media_position: row.media_position,
    text_alignment: row.text_alignment,
    presentation: row.presentation,
    status: row.status,
    position: row.position,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function validateMediaPosition(value: unknown): ContentSectionMediaPosition {
  if (value !== "left" && value !== "right") {
    throw new HttpError(400, "Disposición de imagen inválida");
  }

  return value;
}

function validateTextAlignment(value: unknown): ContentSectionTextAlignment {
  if (value !== "left" && value !== "center") {
    throw new HttpError(400, "Alineación de texto inválida");
  }

  return value;
}

function validatePresentation(value: unknown): ContentSectionPresentation {
  if (value !== "plain" && value !== "surface") {
    throw new HttpError(400, "Presentación inválida");
  }

  return value;
}

function validateStatus(value: unknown): ContentSectionStatus {
  if (value !== "draft" && value !== "published") {
    throw new HttpError(400, "Estado de sección inválido");
  }

  return value;
}

function validatePageKey(value: unknown) {
  const pageKey = requiredString(value, "La página", 50);

  if (!getContentSectionSlots(pageKey)) {
    throw new HttpError(400, "Página inválida");
  }

  return pageKey;
}

function validatePageAndSlot(pageValue: unknown, slotValue: unknown) {
  const pageKey = validatePageKey(pageValue);
  const slotKey = requiredString(slotValue, "El punto de inserción", 50);

  if (!isAllowedContentSectionSlot(pageKey, slotKey)) {
    throw new HttpError(400, "Punto de inserción inválido");
  }

  return { pageKey, slotKey };
}

async function validateImageKey(
  env: Env,
  pageKey: string,
  value: unknown,
) {
  const key = mediaKey(value, "La imagen", {
    allowEmpty: true,
    prefixes: [`sections/${pageKey}/`],
  });

  if (key) {
    await assertMediaExists(env, key, "La imagen");
  }

  return key;
}

async function getContentSectionRow(env: Env, sectionId: string) {
  return env.DB.prepare(
    `SELECT id, page_key, slot_key, title, description, object_key, image_alt,
            media_position, text_alignment, presentation, status, position,
            created_at, updated_at
     FROM content_sections
     WHERE id = ?`,
  )
    .bind(sectionId)
    .first<ContentSectionRow>();
}

async function getContentSectionRowsByPage(env: Env, pageKey: string) {
  const { results } = await env.DB.prepare(
    `SELECT id, page_key, slot_key, title, description, object_key, image_alt,
            media_position, text_alignment, presentation, status, position,
            created_at, updated_at
     FROM content_sections
     WHERE page_key = ?
     ORDER BY slot_key ASC, position ASC, created_at ASC, id ASC`,
  )
    .bind(pageKey)
    .all<ContentSectionRow>();

  return results;
}

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes("unique constraint")
  );
}

export async function handleGetAdminContentSections(
  env: Env,
  origin: string,
  url: URL,
) {
  const pageKey = validatePageKey(url.searchParams.get("page"));
  const slots = getContentSectionSlots(pageKey) ?? [];
  const rows = await getContentSectionRowsByPage(env, pageKey);

  return jsonResponse({
    page_key: pageKey,
    slots: slots.map((slot) => ({ key: slot.key, label: slot.label })),
    sections: rows.map((row) => serializeAdminContentSection(origin, row)),
  });
}

export async function handleCreateContentSection(
  request: Request,
  env: Env,
  origin: string,
) {
  const body = asRecord(await readJsonBody(request));
  const { pageKey, slotKey } = validatePageAndSlot(
    body.page_key,
    body.slot_key,
  );
  const title = requiredString(body.title, "El título", 200);
  const description = requiredString(body.description, "La descripción", 3000);
  const imageKey = await validateImageKey(env, pageKey, body.image_key);
  const imageAlt =
    optionalString(body.image_alt, "El texto alternativo", 200) || null;
  const mediaPosition = validateMediaPosition(body.media_position ?? "left");
  const textAlignment = validateTextAlignment(body.text_alignment ?? "left");
  const presentation = validatePresentation(body.presentation ?? "plain");
  const positionRow = await env.DB.prepare(
    `SELECT COALESCE(MAX(position), 0) AS max_position
     FROM content_sections
     WHERE page_key = ? AND slot_key = ?`,
  )
    .bind(pageKey, slotKey)
    .first<{ max_position: number }>();
  const id = `section-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO content_sections
         (id, page_key, slot_key, title, description, object_key, image_alt,
          media_position, text_alignment, presentation, status, position,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
    )
      .bind(
        id,
        pageKey,
        slotKey,
        title,
        description,
        imageKey,
        imageAlt,
        mediaPosition,
        textAlignment,
        presentation,
        (positionRow?.max_position ?? 0) + 1,
        now,
        now,
      )
      .run();
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(409, "La imagen ya está asociada a otra sección");
    }

    if (imageKey) {
      await deleteUnreferencedKeys(env, [imageKey]).catch(() => undefined);
    }

    throw error;
  }

  const created = await getContentSectionRow(env, id);

  if (!created) {
    throw new HttpError(500, "No se pudo crear la sección");
  }

  return jsonResponse(serializeAdminContentSection(origin, created), 201);
}

export async function handleUpdateContentSection(
  request: Request,
  env: Env,
  origin: string,
  sectionId: string,
) {
  const existing = await getContentSectionRow(env, sectionId);

  if (!existing) {
    throw new HttpError(404, "Sección no encontrada");
  }

  const body = asRecord(await readJsonBody(request));
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const hasTitle = has("title");
  const hasDescription = has("description");
  const hasImageKey = has("image_key");
  const hasImageAlt = has("image_alt");
  const hasMediaPosition = has("media_position");
  const hasTextAlignment = has("text_alignment");
  const hasPresentation = has("presentation");
  const hasStatus = has("status");

  if (
    !hasTitle &&
    !hasDescription &&
    !hasImageKey &&
    !hasImageAlt &&
    !hasMediaPosition &&
    !hasTextAlignment &&
    !hasPresentation &&
    !hasStatus
  ) {
    throw new HttpError(400, "No hay cambios para guardar");
  }

  const title = hasTitle
    ? requiredString(body.title, "El título", 200)
    : existing.title;
  const description = hasDescription
    ? requiredString(body.description, "La descripción", 3000)
    : existing.description;
  const imageKey = hasImageKey
    ? await validateImageKey(env, existing.page_key, body.image_key)
    : existing.object_key;
  const imageAlt = hasImageAlt
    ? optionalString(body.image_alt, "El texto alternativo", 200) || null
    : existing.image_alt;
  const mediaPosition = hasMediaPosition
    ? validateMediaPosition(body.media_position)
    : existing.media_position;
  const textAlignment = hasTextAlignment
    ? validateTextAlignment(body.text_alignment)
    : existing.text_alignment;
  const presentation = hasPresentation
    ? validatePresentation(body.presentation)
    : existing.presentation;
  const status = hasStatus
    ? validateStatus(body.status)
    : existing.status;
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `UPDATE content_sections
       SET title = ?, description = ?, object_key = ?, image_alt = ?,
           media_position = ?, text_alignment = ?, presentation = ?,
           status = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(
        title,
        description,
        imageKey,
        imageAlt,
        mediaPosition,
        textAlignment,
        presentation,
        status,
        now,
        sectionId,
      )
      .run();
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(409, "La imagen ya está asociada a otra sección");
    }

    throw error;
  }

  if (existing.object_key && existing.object_key !== imageKey) {
    await deleteUnreferencedKeys(env, [existing.object_key]);
  }

  const updated = await getContentSectionRow(env, sectionId);

  if (!updated) {
    throw new HttpError(404, "Sección no encontrada");
  }

  return jsonResponse(serializeAdminContentSection(origin, updated));
}

export async function handleDeleteContentSection(env: Env, sectionId: string) {
  const existing = await getContentSectionRow(env, sectionId);

  if (!existing) {
    throw new HttpError(404, "Sección no encontrada");
  }

  await env.DB.prepare("DELETE FROM content_sections WHERE id = ?")
    .bind(sectionId)
    .run();

  if (existing.object_key) {
    await deleteUnreferencedKeys(env, [existing.object_key]);
  }

  return new Response(null, { status: 204 });
}
