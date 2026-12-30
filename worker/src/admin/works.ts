import type { Env } from "../env";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import { deleteUnreferencedKeys } from "./media-store";
import { uploadMediaObject } from "./media";
import {
  arrayValue,
  asRecord,
  optionalString,
  requiredString,
} from "./validation";

interface WorkRow {
  id: string;
  title: string;
  description: string | null;
  status: "draft" | "published";
  position: number;
  created_at: string;
  updated_at: string;
}

interface WorkMediaRow {
  id: string;
  work_id: string;
  object_key: string;
  media_type: "image" | "video";
  alt_text: string | null;
  position: number;
}

interface WorkMediaJson {
  id: string;
  media_type: "image" | "video";
  alt_text: string | null;
  position: number;
  url: string;
}

function mediaUrl(origin: string, mediaId: string) {
  return `${origin}/api/admin/media/${encodeURIComponent(mediaId)}`;
}

function serializeMedia(origin: string, row: WorkMediaRow): WorkMediaJson {
  return {
    id: row.id,
    media_type: row.media_type,
    alt_text: row.alt_text,
    position: row.position,
    url: mediaUrl(origin, row.id),
  };
}

function serializeWork(origin: string, work: WorkRow, media: WorkMediaRow[]) {
  return {
    id: work.id,
    title: work.title,
    description: work.description,
    status: work.status,
    position: work.position,
    created_at: work.created_at,
    updated_at: work.updated_at,
    media: media.map((item) => serializeMedia(origin, item)),
  };
}

async function getWorkRow(env: Env, workId: string) {
  return env.DB.prepare(
    `SELECT id, title, description, status, position, created_at, updated_at
     FROM works WHERE id = ?`,
  )
    .bind(workId)
    .first<WorkRow>();
}

async function getWorkMediaRows(env: Env, workId: string) {
  const { results } = await env.DB.prepare(
    `SELECT id, work_id, object_key, media_type, alt_text, position
     FROM work_media
     WHERE work_id = ?
     ORDER BY position ASC, created_at ASC, id ASC`,
  )
    .bind(workId)
    .all<WorkMediaRow>();
  return results;
}

async function getWorkResponse(env: Env, workId: string, origin: string) {
  const work = await getWorkRow(env, workId);

  if (!work) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const media = await getWorkMediaRows(env, workId);
  return serializeWork(origin, work, media);
}

function validateStatus(value: unknown) {
  if (value !== "draft" && value !== "published") {
    throw new HttpError(400, "Estado de trabajo inválido");
  }
  return value;
}

function workFolder(workId: string) {
  return workId.replace(/[^A-Za-z0-9_-]/g, "_") || "work";
}

export async function handleGetWork(env: Env, origin: string, workId: string) {
  return jsonResponse(await getWorkResponse(env, workId, origin));
}

export async function handleListWorks(env: Env, origin: string) {
  const { results: works } = await env.DB.prepare(
    `SELECT id, title, description, status, position, created_at, updated_at
     FROM works
     ORDER BY position ASC, created_at ASC, id ASC`,
  ).all<WorkRow>();
  const { results: media } = await env.DB.prepare(
    `SELECT id, work_id, object_key, media_type, alt_text, position
     FROM work_media
     ORDER BY position ASC, created_at ASC, id ASC`,
  ).all<WorkMediaRow>();
  const mediaByWork = new Map<string, WorkMediaRow[]>();

  for (const item of media) {
    const list = mediaByWork.get(item.work_id) ?? [];
    list.push(item);
    mediaByWork.set(item.work_id, list);
  }

  return jsonResponse(
    works.map((work) => serializeWork(origin, work, mediaByWork.get(work.id) ?? [])),
  );
}

export async function handleCreateWork(
  request: Request,
  env: Env,
  origin: string,
) {
  const body = asRecord(await readJsonBody(request));
  const title = requiredString(body.title, "El título", 150);
  const descriptionInput = optionalString(body.description, "La descripción", 5000);
  const description = descriptionInput || null;
  const status = body.status === undefined ? "draft" : validateStatus(body.status);
  const positionRow = await env.DB.prepare(
    "SELECT COALESCE(MAX(position), 0) AS max_position FROM works",
  ).first<{ max_position: number }>();
  const id = `work-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO works
       (id, title, description, status, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      title,
      description,
      status,
      (positionRow?.max_position ?? 0) + 1,
      now,
      now,
    )
    .run();

  return jsonResponse(await getWorkResponse(env, id, origin), 201);
}

export async function handleUpdateWork(
  request: Request,
  env: Env,
  origin: string,
  workId: string,
) {
  const existing = await getWorkRow(env, workId);

  if (!existing) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const body = asRecord(await readJsonBody(request));
  const hasTitle = Object.prototype.hasOwnProperty.call(body, "title");
  const hasDescription = Object.prototype.hasOwnProperty.call(body, "description");
  const hasStatus = Object.prototype.hasOwnProperty.call(body, "status");

  if (!hasTitle && !hasDescription && !hasStatus) {
    throw new HttpError(400, "No hay cambios para guardar");
  }

  const title = hasTitle
    ? requiredString(body.title, "El título", 150)
    : existing.title;
  const description = hasDescription
    ? optionalString(body.description, "La descripción", 5000) || null
    : existing.description;
  const status = hasStatus ? validateStatus(body.status) : existing.status;

  await env.DB.prepare(
    `UPDATE works
     SET title = ?, description = ?, status = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  )
    .bind(title, description, status, workId)
    .run();

  return jsonResponse(await getWorkResponse(env, workId, origin));
}

export async function handleDeleteWork(env: Env, workId: string) {
  const work = await getWorkRow(env, workId);

  if (!work) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const media = await getWorkMediaRows(env, workId);
  const keys = media.map((item) => item.object_key);

  await env.DB.batch([
    env.DB.prepare("DELETE FROM work_media WHERE work_id = ?").bind(workId),
    env.DB.prepare("DELETE FROM works WHERE id = ?").bind(workId),
  ]);
  await deleteUnreferencedKeys(env, keys);

  return new Response(null, { status: 204 });
}

export async function handleUploadWorkMedia(
  request: Request,
  env: Env,
  origin: string,
  workId: string,
) {
  const work = await getWorkRow(env, workId);

  if (!work) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const uploaded = await uploadMediaObject(
    request,
    env,
    `works/${workFolder(workId)}`,
    true,
  );
  const positionRow = await env.DB.prepare(
    "SELECT COALESCE(MAX(position), 0) AS max_position FROM work_media WHERE work_id = ?",
  )
    .bind(workId)
    .first<{ max_position: number }>();
  const mediaId = `media-${crypto.randomUUID()}`;

  try {
    await env.DB.prepare(
      `INSERT INTO work_media
         (id, work_id, object_key, media_type, alt_text, position, created_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?)`,
    )
      .bind(
        mediaId,
        workId,
        uploaded.key,
        uploaded.kind,
        (positionRow?.max_position ?? 0) + 1,
        new Date().toISOString(),
      )
      .run();
  } catch (error) {
    await env.MEDIA.delete(uploaded.key).catch(() => undefined);
    throw error;
  }

  return jsonResponse(await getWorkResponse(env, workId, origin), 201);
}

export async function handleReplaceWorkMedia(
  request: Request,
  env: Env,
  origin: string,
  workId: string,
  mediaId: string,
) {
  const work = await getWorkRow(env, workId);

  if (!work) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const existing = await env.DB.prepare(
    `SELECT id, work_id, object_key, media_type, alt_text, position
     FROM work_media
     WHERE id = ? AND work_id = ?`,
  )
    .bind(mediaId, workId)
    .first<WorkMediaRow>();

  if (!existing) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const uploaded = await uploadMediaObject(
    request,
    env,
    `works/${workFolder(workId)}`,
    true,
  );
  const newMediaId = `media-${crypto.randomUUID()}`;

  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO work_media
           (id, work_id, object_key, media_type, alt_text, position, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        newMediaId,
        workId,
        uploaded.key,
        uploaded.kind,
        existing.alt_text,
        existing.position,
        new Date().toISOString(),
      ),
      env.DB.prepare("DELETE FROM work_media WHERE id = ?").bind(mediaId),
    ]);
  } catch (error) {
    await env.MEDIA.delete(uploaded.key).catch(() => undefined);
    throw error;
  }

  await deleteUnreferencedKeys(env, [existing.object_key]);
  return jsonResponse(await getWorkResponse(env, workId, origin));
}

export async function handleUpdateWorkMedia(
  request: Request,
  env: Env,
  origin: string,
  workId: string,
  mediaId: string,
) {
  const existing = await env.DB.prepare(
    "SELECT id FROM work_media WHERE id = ? AND work_id = ?",
  )
    .bind(mediaId, workId)
    .first<{ id: string }>();

  if (!existing) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  const body = asRecord(await readJsonBody(request));
  const altText = optionalString(body.altText, "El texto alternativo", 200) || null;

  await env.DB.prepare(
    "UPDATE work_media SET alt_text = ? WHERE id = ? AND work_id = ?",
  )
    .bind(altText, mediaId, workId)
    .run();

  return jsonResponse(await getWorkResponse(env, workId, origin));
}

export async function handleDeleteWorkMedia(
  env: Env,
  origin: string,
  workId: string,
  mediaId: string,
) {
  const existing = await env.DB.prepare(
    `SELECT id, work_id, object_key, media_type, alt_text, position
     FROM work_media
     WHERE id = ? AND work_id = ?`,
  )
    .bind(mediaId, workId)
    .first<WorkMediaRow>();

  if (!existing) {
    throw new HttpError(404, "Archivo no encontrado");
  }

  await env.DB.prepare("DELETE FROM work_media WHERE id = ? AND work_id = ?")
    .bind(mediaId, workId)
    .run();
  await deleteUnreferencedKeys(env, [existing.object_key]);

  return jsonResponse(await getWorkResponse(env, workId, origin));
}

export async function handleReorderWorkMedia(
  request: Request,
  env: Env,
  origin: string,
  workId: string,
) {
  const work = await getWorkRow(env, workId);

  if (!work) {
    throw new HttpError(404, "Trabajo no encontrado");
  }

  const body = asRecord(await readJsonBody(request));
  const mediaIds = arrayValue(body.mediaIds, "El orden de los archivos", 200);
  const normalizedIds = mediaIds.map((id, index) => {
    if (typeof id !== "string" || !id) {
      throw new HttpError(400, `El identificador ${index + 1} es inválido`);
    }
    return id;
  });

  if (new Set(normalizedIds).size !== normalizedIds.length) {
    throw new HttpError(400, "El orden contiene archivos duplicados");
  }

  const currentMedia = await getWorkMediaRows(env, workId);
  const currentIds = new Set(currentMedia.map((item) => item.id));

  if (
    normalizedIds.length !== currentIds.size ||
    normalizedIds.some((id) => !currentIds.has(id))
  ) {
    throw new HttpError(409, "El orden no coincide con los archivos actuales");
  }

  await env.DB.batch(
    normalizedIds.map((id, index) =>
      env.DB.prepare(
        "UPDATE work_media SET position = ? WHERE id = ? AND work_id = ?",
      ).bind(index + 1, id, workId),
    ),
  );

  return jsonResponse(await getWorkResponse(env, workId, origin));
}
