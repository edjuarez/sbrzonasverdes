import type { Env } from "../env";

function collectKeys(value: unknown, keys: Set<string>) {
  if (typeof value === "string") {
    if (
      value.startsWith("home/") ||
      value.startsWith("works/") ||
      value.startsWith("gallery/")
    ) {
      keys.add(value);
    }
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectKeys(item, keys);
    }
    return;
  }

  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectKeys(item, keys);
    }
  }
}

export async function collectReferencedKeys(env: Env) {
  const [homeRows, workRows, galleryRows, contentSectionRows] = await Promise.all([
    env.DB.prepare("SELECT content FROM home_content").all<{ content: string }>(),
    env.DB.prepare("SELECT object_key FROM work_media").all<{ object_key: string }>(),
    env.DB.prepare("SELECT object_key FROM gallery_items").all<{ object_key: string }>(),
    env.DB.prepare(
      "SELECT object_key FROM content_sections WHERE object_key IS NOT NULL",
    ).all<{ object_key: string }>(),
  ]);

  const keys = new Set<string>();

  for (const row of homeRows.results) {
    try {
      collectKeys(JSON.parse(row.content), keys);
    } catch {
      continue;
    }
  }

  for (const row of workRows.results) {
    if (row.object_key) {
      keys.add(row.object_key);
    }
  }

  for (const row of galleryRows.results) {
    if (row.object_key) {
      keys.add(row.object_key);
    }
  }

  for (const row of contentSectionRows.results) {
    if (row.object_key) {
      keys.add(row.object_key);
    }
  }

  return keys;
}

export async function deleteUnreferencedKeys(env: Env, candidates: string[]) {
  const unique = [...new Set(candidates.filter(Boolean))];

  if (unique.length === 0) {
    return [];
  }

  const referenced = await collectReferencedKeys(env);
  const deletable = unique.filter((key) => !referenced.has(key));

  if (deletable.length === 0) {
    return [];
  }

  await env.MEDIA.delete(deletable);
  return deletable;
}
