
import {
  S3Client,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

dotenv.config({ path: '.env.local' });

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
  throw new Error('Faltan credenciales de R2 en .env.local');
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

const imageExtensions = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
  'gif',
]);

const sections = ['hero', 'about', 'services', 'projects'];

function escapeSQL(value) {
  return String(value).replace(/'/g, "''");
}

function getAltText(key) {
  const filename = key.split('/').pop() ?? '';

  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function isImage(key) {
  const extension = key.split('.').pop()?.toLowerCase();
  return imageExtensions.has(extension);
}

async function listR2Objects() {
  const objects = [];
  let continuationToken;

  do {
    const response = await s3.send(
      new ListObjectsV2Command({
        Bucket: R2_BUCKET_NAME,
        Prefix: 'home/',
        ContinuationToken: continuationToken,
      }),
    );

    objects.push(...(response.Contents ?? []));
    continuationToken = response.NextContinuationToken;
  } while (continuationToken);

  return objects;
}

function createUpdate(section, field, value, isJson = false) {
  const sqlValue = isJson
    ? `json('${escapeSQL(JSON.stringify(value))}')`
    : value === null
      ? 'NULL'
      : `'${escapeSQL(value)}'`;

  return `
    UPDATE home_content
    SET
      content = json_set(content, '$.${field}', ${sqlValue}),
      updated_at = CURRENT_TIMESTAMP
    WHERE section = '${section}';
  `;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  console.log('Leyendo imágenes de R2...');

  const objects = await listR2Objects();

  const mediaMap = new Map(
    sections.map((section) => [section, []]),
  );

  for (const object of objects) {
    const key = object.Key;

    if (!key || !isImage(key)) continue;

    const match = key.match(/^home\/([^/]+)\/.+/);

    if (!match) continue;

    const section = match[1];

    if (!mediaMap.has(section)) continue;

    mediaMap.get(section).push({
      image: key,
      alt: getAltText(key),
    });
  }

  for (const media of mediaMap.values()) {
    media.sort((a, b) =>
      a.image.localeCompare(b.image, undefined, {
        numeric: true,
      }),
    );
  }

  const totalImages = [...mediaMap.values()].reduce(
    (total, media) => total + media.length,
    0,
  );

  if (totalImages === 0) {
    throw new Error(
      'No se encontraron imágenes en home/. No se modificó D1.',
    );
  }

  const statements = [];

  // HERO: reemplaza automáticamente el array slides.
  statements.push(
    createUpdate('hero', 'slides', mediaMap.get('hero'), true),
  );

  // ABOUT: utiliza la primera imagen encontrada.
  statements.push(
    createUpdate(
      'about',
      'image',
      mediaMap.get('about')[0]?.image ?? null,
    ),
  );

  // SERVICES: guarda todas las imágenes detectadas.
  statements.push(
    createUpdate(
      'services',
      'images',
      mediaMap.get('services'),
      true,
    ),
  );

  // PROJECTS: guarda todas las imágenes detectadas.
  statements.push(
    createUpdate(
      'projects',
      'images',
      mediaMap.get('projects'),
      true,
    ),
  );

  console.log('\nArchivos encontrados:');

  for (const section of sections) {
    const media = mediaMap.get(section);

    console.log(`\n${section}: ${media.length} imágenes`);

    media.forEach((item) => {
      console.log(`  ${item.image}`);
    });
  }

  if (dryRun) {
    console.log('\nModo de prueba: no se modificó D1.');
    console.log('\nSQL generado:\n', statements.join('\n'));
    return;
  }

  const tempDirectory = mkdtempSync(
    path.join(tmpdir(), 'sbr-home-sync-'),
  );

  const sqlFile = path.join(tempDirectory, 'sync-home.sql');

  try {
    writeFileSync(sqlFile, statements.join('\n'), 'utf8');

    console.log('\nActualizando D1 remoto...');

    execFileSync(
      'npx',
      [
        'wrangler',
        'd1',
        'execute',
        'sbr-zonas-verdes-db',
        '--remote',
        '--file',
        sqlFile,
        '--config',
        'worker/wrangler.jsonc',
      ],
      {
        stdio: 'inherit',
        shell: process.platform === 'win32',
      },
    );

    console.log('\nSincronización de imágenes completada.');
    console.log(`Total de imágenes: ${totalImages}`);
  } finally {
    rmSync(tempDirectory, {
      recursive: true,
      force: true,
    });
  }
}

main().catch((error) => {
  console.error('Error durante la sincronización:', error);
  process.exitCode = 1;
});
