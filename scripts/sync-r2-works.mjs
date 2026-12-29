import {
  S3Client,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import dotenv from "dotenv";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

dotenv.config({ path: ".env.local" });

const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
} = process.env;

if (
  !R2_ACCOUNT_ID ||
  !R2_ACCESS_KEY_ID ||
  !R2_SECRET_ACCESS_KEY ||
  !R2_BUCKET_NAME
) {
  throw new Error("Faltan credenciales de R2 en .env.local");
}

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

const imageExtensions = new Set([
  "jpg", "jpeg", "png", "webp", "avif", "gif",
]);

const videoExtensions = new Set([
  "mp4", "webm", "mov", "m4v",
]);

function createId(prefix, value) {
  const hash = createHash("sha256")
    .update(value)
    .digest("hex")
    .slice(0, 16);

  return `${prefix}-${hash}`;
}

function escapeSQL(value) {
  return String(value).replace(/'/g, "''");
}

function formatTitle(folder) {
  return folder
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getMediaType(key) {
  const extension = key.split(".").pop()?.toLowerCase();

  if (imageExtensions.has(extension)) return "image";
  if (videoExtensions.has(extension)) return "video";

  return null;
}

async function listR2Objects() {
  const objects = [];
  let continuationToken;

  do {
    const response = await s3.send(
      new ListObjectsV2Command({
        Bucket: R2_BUCKET_NAME,
        Prefix: "works/",
        ContinuationToken: continuationToken,
      }),
    );

    objects.push(...(response.Contents ?? []));
    continuationToken = response.NextContinuationToken;
  } while (continuationToken);

  return objects;
}

async function main() {
  const publish = process.argv.includes("--publish");

  console.log("Leyendo archivos de R2...");

  const objects = await listR2Objects();
  const worksMap = new Map();

  for (const object of objects) {
    const key = object.Key;

    if (!key) continue;

    // Estructura: works/carpeta/archivo
    const match = key.match(/^works\/([^/]+)\/([^/]+)$/);

    if (!match) continue;

    const [, folder, filename] = match;
    const mediaType = getMediaType(key);

    if (!mediaType) {
      console.log(`Formato ignorado: ${key}`);
      continue;
    }

    if (!worksMap.has(folder)) {
      worksMap.set(folder, []);
    }

    worksMap.get(folder).push({
      key,
      filename,
      mediaType,
    });
  }

  if (worksMap.size === 0) {
    console.log("No se encontraron archivos compatibles.");
    return;
  }

  const statements = [];
  const folders = [...worksMap.keys()].sort();

  folders.forEach((folder, workIndex) => {
    const workId = createId("work", folder);
    const title = formatTitle(folder);

    statements.push(`
      INSERT INTO works (
        id, title, description, status, position, created_at
      )
      VALUES (
        '${workId}',
        '${escapeSQL(title)}',
        NULL,
        '${publish ? "published" : "draft"}',
        ${workIndex + 1},
        CURRENT_TIMESTAMP
      )
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title
        ${publish ? ", status = 'published'" : ""};
    `);

    const media = worksMap.get(folder);

    media.sort((a, b) => a.key.localeCompare(b.key));

    media.forEach((item, mediaIndex) => {
      const mediaId = createId("media", item.key);

      statements.push(`
        INSERT INTO work_media (
          id, work_id, object_key,
          media_type, alt_text, position
        )
        VALUES (
          '${mediaId}',
          '${workId}',
          '${escapeSQL(item.key)}',
          '${item.mediaType}',
          NULL,
          ${mediaIndex + 1}
        )
        ON CONFLICT(id) DO UPDATE SET
          work_id = excluded.work_id,
          object_key = excluded.object_key,
          media_type = excluded.media_type,
          position = excluded.position;
      `);

      console.log(`  ${item.mediaType}: ${item.key}`);
    });

    console.log(`Trabajo: ${title} (${media.length} archivos)`);
  });

  const sql = statements.join("\n");

  const tempDirectory = mkdtempSync(
    path.join(tmpdir(), "sbr-sync-"),
  );

  const sqlFile = path.join(tempDirectory, "sync.sql");

  try {
    writeFileSync(sqlFile, sql, "utf8");

    console.log("\nSincronizando con D1 remoto...");

    execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "execute",
        "sbr-zonas-verdes-db",
        "--remote",
        "--file",
        sqlFile,
        "--config",
        "worker/wrangler.jsonc",
      ],
      {
        stdio: "inherit",
        shell: process.platform === "win32",
      },
    );

    console.log("\nSincronización completada.");
    console.log(`Trabajos encontrados: ${folders.length}`);
  } finally {
    rmSync(tempDirectory, {
      recursive: true,
      force: true,
    });
  }
}

main().catch((error) => {
  console.error("Error durante la sincronización:", error);
  process.exitCode = 1;
});