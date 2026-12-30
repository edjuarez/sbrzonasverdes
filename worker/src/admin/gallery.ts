import type { Env } from "../env";
import {
  adminGalleryMediaUrl,
  readGallerySettings,
  serveGalleryMedia,
  type GalleryItemRow,
  type GalleryMediaType,
  type GalleryStatus,
} from "../gallery";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import { deleteUnreferencedKeys } from "./media-store";
import { uploadMediaObject } from "./media";
import {
  arrayValue,
  asRecord,
  optionalString,
  requiredString,
} from "./validation";

function serializeAdminGalleryItem(origin: string, row: GalleryItemRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    media_type: row.media_type,
    status: row.status,
    position: row.position,
    url: adminGalleryMediaUrl(origin, row.id),
  };
}

function validateStatus(value: unknown): GalleryStatus {
  if (value !== "draft" && value !== "published") {
    throw new HttpError(400, "Estado de elemento inválido");
  }

  return value;
}

async function getGalleryItemRow(env: Env, itemId: string) {
  return env.DB.prepare(
    `SELECT id, title, description, media_type, object_key, status, position,
            created_at, updated_at
     FROM gallery_items
     WHERE id = ?`,
  )
    .bind(itemId)
    .first<GalleryItemRow>();
}

async function getAllGalleryRows(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT id, title, description, media_type, object_key, status, position,
            created_at, updated_at
     FROM gallery_items
     ORDER BY position ASC, created_at ASC, id ASC`,
  ).all<GalleryItemRow>();

  return results;
}

export async function getAdminGallery(env: Env, origin: string) {
  const settings = await readGallerySettings(env);
  const rows = await getAllGalleryRows(env);

  return {
    ...settings,
    items: rows.map((row) => serializeAdminGalleryItem(origin, row)),
  };
}

export async function handleGetAdminGallery(env: Env, origin: string) {
  return jsonResponse(await getAdminGallery(env, origin));
}

export async function handleUpdateGallerySettings(request: Request, env: Env) {
  const body = asRecord(await readJsonBody(request));
  const title = requiredString(body.title, "El título", 200);
  const description = requiredString(body.description, "La descripción", 2000);

  await env.DB.prepare(
    `INSERT INTO gallery_settings (id, title, description, updated_at)
     VALUES (1, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       description = excluded.description,
       updated_at = CURRENT_TIMESTAMP`,
  )
    .bind(title, description)
    .run();

  return jsonResponse({ title, description });
}

export async function handleUploadGalleryItem(
  request: Request,
  env: Env,
  origin: string,
  url: URL,
) {
  const titleInput = optionalString(
    url.searchParams.get("title"),
    "El título",
    150,
  );
  const description =
    optionalString(
      url.searchParams.get("description"),
      "La descripción",
      2000,
    ) || null;
  const uploaded = await uploadMediaObject(
    request,
    env,
    (kind) => (kind === "image" ? "gallery/images" : "gallery/videos"),
    true,
  );
  const title =
    titleInput || (uploaded.kind === "video" ? "Sin título" : "");
  const positionRow = await env.DB.prepare(
    "SELECT COALESCE(MAX(position), 0) AS max_position FROM gallery_items",
  ).first<{ max_position: number }>();
  const id = `gallery-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO gallery_items
         (id, title, description, media_type, object_key, status, position,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
    )
      .bind(
        id,
        title,
        description,
        uploaded.kind,
        uploaded.key,
        (positionRow?.max_position ?? 0) + 1,
        now,
        now,
      )
      .run();
  } catch (error) {
    await env.MEDIA.delete(uploaded.key).catch(() => undefined);
    throw error;
  }

  const created = await getGalleryItemRow(env, id);

  if (!created) {
    throw new HttpError(500, "No se pudo crear el elemento");
  }

  return jsonResponse(serializeAdminGalleryItem(origin, created), 201);
}

export async function handleUpdateGalleryItem(
  request: Request,
  env: Env,
  origin: string,
  itemId: string,
) {
  const existing = await getGalleryItemRow(env, itemId);

  if (!existing) {
    throw new HttpError(404, "Elemento no encontrado");
  }

  const body = asRecord(await readJsonBody(request));
  const hasTitle = Object.prototype.hasOwnProperty.call(body, "title");
  const hasDescription = Object.prototype.hasOwnProperty.call(
    body,
    "description",
  );
  const hasStatus = Object.prototype.hasOwnProperty.call(body, "status");

  if (!hasTitle && !hasDescription && !hasStatus) {
    throw new HttpError(400, "No hay cambios para guardar");
  }

  const title = hasTitle
    ? existing.media_type === "image"
      ? optionalString(body.title, "El título", 150)
      : requiredString(body.title, "El título", 150)
    : existing.title;
  const description = hasDescription
    ? optionalString(body.description, "La descripción", 2000) || null
    : existing.description;
  const status = hasStatus ? validateStatus(body.status) : existing.status;

  await env.DB.prepare(
    `UPDATE gallery_items
     SET title = ?, description = ?, status = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  )
    .bind(title, description, status, itemId)
    .run();

  const updated = await getGalleryItemRow(env, itemId);

  if (!updated) {
    throw new HttpError(404, "Elemento no encontrado");
  }

  return jsonResponse(serializeAdminGalleryItem(origin, updated));
}

export async function handleDeleteGalleryItem(env: Env, itemId: string) {
  const existing = await getGalleryItemRow(env, itemId);

  if (!existing) {
    throw new HttpError(404, "Elemento no encontrado");
  }

  await env.DB.prepare("DELETE FROM gallery_items WHERE id = ?")
    .bind(itemId)
    .run();
  await deleteUnreferencedKeys(env, [existing.object_key]);

  return new Response(null, { status: 204 });
}

export async function handleReorderGalleryItems(
  request: Request,
  env: Env,
  origin: string,
) {
  const body = asRecord(await readJsonBody(request));
  const rawIds = arrayValue(body.itemIds, "El orden de los elementos", 500);
  const itemIds = rawIds.map((id, index) => {
    if (typeof id !== "string" || !id) {
      throw new HttpError(400, `El identificador ${index + 1} es inválido`);
    }

    return id;
  });

  if (new Set(itemIds).size !== itemIds.length) {
    throw new HttpError(400, "El orden contiene elementos duplicados");
  }

  const currentRows = await getAllGalleryRows(env);
  const currentIds = new Set(currentRows.map((row) => row.id));

  if (
    itemIds.length !== currentIds.size ||
    itemIds.some((id) => !currentIds.has(id))
  ) {
    throw new HttpError(409, "El orden no coincide con los elementos actuales");
  }

  if (itemIds.length > 0) {
    await env.DB.batch(
      itemIds.map((id, index) =>
        env.DB.prepare(
          "UPDATE gallery_items SET position = ? WHERE id = ?",
        ).bind(index + 1, id),
      ),
    );
  }

  return jsonResponse(await getAdminGallery(env, origin));
}

export async function handleGetAdminGalleryItemMedia(
  request: Request,
  env: Env,
  itemId: string,
) {
  const existing = await env.DB.prepare(
    "SELECT object_key, media_type FROM gallery_items WHERE id = ?",
  )
    .bind(itemId)
    .first<{ object_key: string; media_type: GalleryMediaType }>();

  if (!existing) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  return serveGalleryMedia(
    request,
    env,
    existing.object_key,
    existing.media_type,
    "private, no-store",
  );
}
