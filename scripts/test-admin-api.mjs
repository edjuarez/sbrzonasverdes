import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  KDF_ITERATIONS,
  KDF_VERSION,
  bytesToBase64Url,
  deriveVerifier,
  generateSalt,
  hashVerifier,
} from "../shared/admin-auth.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");
const CONFIG_PATH = "worker/wrangler.jsonc";
const DB_NAME = "sbr-zonas-verdes-db";
const ALLOWED_ORIGIN = "http://localhost:5173";
const LOCALHOST_LOOPBACK_ORIGIN = "http://127.0.0.1:5173";
const PRODUCTION_ORIGIN = "https://sbr-zonas-verdes.pages.dev";
const PREVIEW_ORIGIN = "https://914173b7.sbr-zonas-verdes.pages.dev";
const BRANCH_PREVIEW_ORIGIN = "https://rama-prueba.sbr-zonas-verdes.pages.dev";
const INVALID_PAGES_ORIGIN = "https://otro-proyecto.pages.dev";
const SIMILAR_ORIGIN = "https://sbr-zonas-verdes-api.pages.dev";
const EXTERNAL_ORIGIN = "https://origen-malicioso.example";
const TEST_USERNAME = "admin";
const TEST_PASSWORD = "Prueba-Local-2026!";
const SESSION_SECRET = "test-session-secret-para-pruebas-locales-0123456789abcdef";

let passed = 0;

function check(label, condition, details = "") {
  if (!condition) {
    throw new Error(`Fallo: ${label}${details ? ` (${details})` : ""}`);
  }

  passed += 1;
  console.log(`OK  ${label}`);
}

function runWrangler(args, { input } = {}) {
  const result = spawnSync(process.execPath, [wranglerBin, ...args], {
    cwd: root,
    encoding: "utf8",
    input,
    maxBuffer: 50 * 1024 * 1024,
  });

  if (result.status !== 0) {
    throw new Error(
      `Wrangler falló (${args.join(" ")}):\n${result.stdout}\n${result.stderr}`,
    );
  }

  return result.stdout ?? "";
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sha256Base64Url(value) {
  return crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(value))
    .then((digest) => bytesToBase64Url(new Uint8Array(digest)));
}

function createMediaFixtures() {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2n1sAAAAASUVORK5CYII=",
    "base64",
  );
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
    Buffer.from("JFIF\0prueba-jpeg"),
  ]);
  const gif = Buffer.concat([
    Buffer.from("GIF89a", "ascii"),
    Buffer.from([0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00]),
  ]);
  const webp = Buffer.concat([
    Buffer.from("RIFF", "ascii"),
    Buffer.from([0x10, 0x00, 0x00, 0x00]),
    Buffer.from("WEBPVP8 prueba-webp", "ascii"),
  ]);
  const avif = Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from("ftypavif", "ascii"),
    Buffer.from("avifmif1miaf", "ascii"),
  ]);
  const mp4 = Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from("ftypisom", "ascii"),
    Buffer.from("isomiso2mp41", "ascii"),
  ]);
  const webm = Buffer.concat([
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
    Buffer.from("prueba-webm-contenido", "ascii"),
  ]);

  return { png, jpeg, gif, webp, avif, mp4, webm };
}

async function main() {
  const persistDir = mkdtempSync(
    path.join(tmpdir(), "sbr-admin-api-test-"),
  );
  const media = createMediaFixtures();
  const salt = generateSalt();
  const verifier = await deriveVerifier(TEST_PASSWORD, salt, KDF_ITERATIONS);
  const verifierHash = await hashVerifier(verifier);
  const wrongVerifier = await deriveVerifier(
    "Contraseña-Incorrecta-2026!",
    salt,
    KDF_ITERATIONS,
  );
  const now = Math.floor(Date.now() / 1000);
  let devProcess = null;
  let serverLogs = "";
  let port = 0;
  let baseUrl = "";

  const collectLogs = (chunk) => {
    serverLogs = `${serverLogs}${chunk}`.slice(-8000);
  };

  const stopDev = async () => {
    if (!devProcess) {
      return;
    }

    const child = devProcess;
    const pid = child.pid;
    devProcess = null;

    if (process.platform === "win32" && pid) {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGTERM");
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  };

  const startDev = async ({ withSecret }) => {
    const inspectorPort = await freePort();
    const args = [
      wranglerBin,
      "dev",
      "--config",
      CONFIG_PATH,
      "--local",
      "--persist-to",
      persistDir,
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--inspector-port",
      String(inspectorPort),
      "--show-interactive-dev-session=false",
      "--log-level",
      "error",
    ];

    if (withSecret) {
      args.push("--var", `SESSION_SECRET:${SESSION_SECRET}`);
    }

    devProcess = spawn(process.execPath, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NO_COLOR: "1" },
    });

    devProcess.stdout.on("data", (chunk) => collectLogs(String(chunk)));
    devProcess.stderr.on("data", (chunk) => collectLogs(String(chunk)));

    const deadline = Date.now() + 45_000;

    while (Date.now() < deadline) {
      if (devProcess.exitCode !== null) {
        throw new Error(`Wrangler dev finalizó antes de tiempo:\n${serverLogs}`);
      }

      try {
        const response = await fetch(`${baseUrl}/api/health`);

        if (response.ok) {
          return;
        }
      } catch {
        // Esperando inicio
      }

      await new Promise((resolve) => setTimeout(resolve, 250));
    }

    throw new Error(`Wrangler dev no inició a tiempo:\n${serverLogs}`);
  };

  const send = async (
    target,
    {
      method = "GET",
      headers = {},
      body,
      cookie,
      csrf,
      origin,
      ip,
    } = {},
  ) => {
    const url = /^https?:\/\//i.test(target) ? target : `${baseUrl}${target}`;
    const requestHeaders = new Headers(headers);

    if (origin) {
      requestHeaders.set("Origin", origin);
    }
    if (cookie) {
      requestHeaders.set("Cookie", `sbr_admin_session=${cookie}`);
    }
    if (csrf) {
      requestHeaders.set("X-CSRF-Token", csrf);
    }
    if (ip) {
      requestHeaders.set("CF-Connecting-IP", ip);
    }

    let requestBody;

    if (body !== undefined) {
      if (body && typeof body === "object" && !(body instanceof Blob)) {
        requestHeaders.set("Content-Type", "application/json");
        requestBody = JSON.stringify(body);
      } else {
        requestBody = body;
      }
    }

    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: requestBody,
      redirect: "manual",
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    const text = buffer.toString("utf8");

    return {
      status: response.status,
      headers: response.headers,
      setCookies: response.headers.getSetCookie?.() ?? [],
      buffer,
      text,
      json() {
        return JSON.parse(text);
      },
    };
  };

  const mediaUpload = (
    target,
    bytes,
    contentType,
    options = {},
  ) =>
    send(target, {
      ...options,
      method: "POST",
      body: new Blob([bytes], { type: contentType }),
      headers: { "Content-Type": contentType, ...(options.headers ?? {}) },
    });

  const extractSessionCookie = (response) => {
    for (const header of response.setCookies) {
      const match = header.match(/^sbr_admin_session=([^;]*)/);
      if (match) {
        return match[1] || null;
      }
    }

    return null;
  };

  const adminJson = (target, method, body, { cookie, csrf }) =>
    send(target, {
      method,
      body,
      cookie,
      csrf,
      origin: ALLOWED_ORIGIN,
    });

  try {
    mkdirSync(persistDir, { recursive: true });

    console.log("Aplicando migraciones en D1 temporal...");
    runWrangler([
      "d1",
      "migrations",
      "apply",
      DB_NAME,
      "--local",
      "--persist-to",
      persistDir,
      "--config",
      CONFIG_PATH,
    ]);

    const seedSql = `
      INSERT INTO admin_users
        (id, username, verifier_hash, salt, kdf_version, created_at, updated_at)
      VALUES
        (1, ${sqlString(TEST_USERNAME)}, ${sqlString(verifierHash)}, ${sqlString(salt)}, ${KDF_VERSION}, ${now}, ${now});
      UPDATE site_settings
      SET content = json_set(content, '$.social.youtube', 'https://www.youtube.com/@sbr-prueba')
      WHERE setting_key = 'business';
    `;
    const seedFile = path.join(persistDir, "seed.sql");
    writeFileSync(seedFile, seedSql, "utf8");
    runWrangler([
      "d1",
      "execute",
      DB_NAME,
      "--local",
      "--persist-to",
      persistDir,
      "--config",
      CONFIG_PATH,
      "--file",
      seedFile,
    ]);

    port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Iniciando Worker local en ${baseUrl}...`);
    await startDev({ withSecret: true });

    console.log("\n== Salud y endpoints públicos ==");
    const health = await send("/api/health");
    check("health responde 200", health.status === 200 && health.json().status === "ok");

    const publicHome = await send("/api/home");
    const publicHomeJson = publicHome.json();
    check(
      "home público conserva todas las secciones",
      publicHome.status === 200 &&
        ["hero", "about", "services", "projects", "benefits", "contact", "footer"].every(
          (section) => section in publicHomeJson,
        ),
    );

    const publicSettings = await send("/api/settings");
    check(
      "settings público responde con youtube existente",
      publicSettings.status === 200 &&
        publicSettings.json().social.youtube ===
          "https://www.youtube.com/@sbr-prueba",
    );

    const publicWorks = await send("/api/works");
    check(
      "works público responde lista vacía",
      publicWorks.status === 200 && Array.isArray(publicWorks.json()) && publicWorks.json().length === 0,
    );

    const publicCors = await send("/api/health", { origin: ALLOWED_ORIGIN });
    check(
      "CORS público permite origen configurado",
      publicCors.headers.get("access-control-allow-origin") === ALLOWED_ORIGIN &&
        !publicCors.headers.get("access-control-allow-credentials") &&
        (publicCors.headers.get("vary") ?? "").includes("Origin"),
    );
    const productionCors = await send("/api/health", {
      origin: PRODUCTION_ORIGIN,
    });
    check(
      "CORS público permite origen estable de producción",
      productionCors.status === 200 &&
        productionCors.headers.get("access-control-allow-origin") ===
          PRODUCTION_ORIGIN &&
        (productionCors.headers.get("vary") ?? "").includes("Origin"),
    );
    const previewCors = await send("/api/health", { origin: PREVIEW_ORIGIN });
    check(
      "CORS público permite preview legítima",
      previewCors.status === 200 &&
        previewCors.headers.get("access-control-allow-origin") === PREVIEW_ORIGIN,
    );
    const branchPreviewCors = await send("/api/health", {
      origin: BRANCH_PREVIEW_ORIGIN,
    });
    check(
      "CORS público permite alias de rama de preview",
      branchPreviewCors.status === 200 &&
        branchPreviewCors.headers.get("access-control-allow-origin") ===
          BRANCH_PREVIEW_ORIGIN,
    );
    const loopbackCors = await send("/api/health", {
      origin: LOCALHOST_LOOPBACK_ORIGIN,
    });
    check(
      "CORS público permite 127.0.0.1 local",
      loopbackCors.status === 200 &&
        loopbackCors.headers.get("access-control-allow-origin") ===
          LOCALHOST_LOOPBACK_ORIGIN,
    );
    for (const [label, origin] of [
      ["otro proyecto de pages.dev", INVALID_PAGES_ORIGIN],
      ["dominio similar", SIMILAR_ORIGIN],
      ["dominio externo", EXTERNAL_ORIGIN],
    ]) {
      const rejected = await send("/api/health", { origin });
      const rejectedOptions = await send("/api/health", {
        method: "OPTIONS",
        origin,
      });
      check(
        `CORS público rechaza ${label} en GET y OPTIONS`,
        rejected.status === 403 &&
          !rejected.headers.get("access-control-allow-origin") &&
          rejectedOptions.status === 403 &&
          !rejectedOptions.headers.get("access-control-allow-origin") &&
          !rejectedOptions.headers.get("access-control-allow-methods") &&
          !rejectedOptions.headers.get("access-control-allow-headers"),
      );
    }
    const publicOptions = await send("/api/home", {
      method: "OPTIONS",
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preflight público responde 204",
      publicOptions.status === 204 &&
        publicOptions.headers.get("access-control-allow-origin") ===
          ALLOWED_ORIGIN &&
        publicOptions.headers.get("access-control-allow-methods") === "GET, OPTIONS" &&
        !publicOptions.headers.get("access-control-allow-credentials") &&
        (publicOptions.headers.get("vary") ?? "").includes("Origin"),
    );
    const publicNoOrigin = await send("/api/works");
    check(
      "ruta pública sin Origin sigue funcionando",
      publicNoOrigin.status === 200,
    );

    const badMediaKey = await send("/api/media?key=../secreto");
    check("media público rechaza clave inválida", badMediaKey.status === 400);
    const missingMedia = await send("/api/media?key=home/hero/no-existe.png");
    check("media público devuelve 404 si no existe", missingMedia.status === 404);

    console.log("\n== Autenticación, origen y CSRF ==");
    const noAuthSettings = await send("/api/admin/settings", {
      origin: ALLOWED_ORIGIN,
    });
    check("endpoint admin sin sesión devuelve 401", noAuthSettings.status === 401);
    const noOriginAdminSettings = await send("/api/admin/settings");
    check(
      "ruta admin sin Origin y sin sesión devuelve 401",
      noOriginAdminSettings.status === 401 &&
        !noOriginAdminSettings.headers.get("access-control-allow-origin"),
    );
    const adminPreviewCors = await send("/api/admin/auth-config", {
      origin: PREVIEW_ORIGIN,
    });
    check(
      "ruta admin permite preview legítima con credenciales",
      adminPreviewCors.status === 200 &&
        adminPreviewCors.headers.get("access-control-allow-origin") ===
          PREVIEW_ORIGIN &&
        adminPreviewCors.headers.get("access-control-allow-credentials") ===
          "true" &&
        (adminPreviewCors.headers.get("vary") ?? "").includes("Origin"),
    );
    const adminProductionCors = await send("/api/admin/auth-config", {
      origin: PRODUCTION_ORIGIN,
    });
    check(
      "ruta admin permite origen estable de producción",
      adminProductionCors.status === 200 &&
        adminProductionCors.headers.get("access-control-allow-origin") ===
          PRODUCTION_ORIGIN,
    );

    const authConfig = await send("/api/admin/auth-config");
    const authConfigJson = authConfig.json();
    check(
      "auth-config expone solo salt y parámetros KDF",
      authConfig.status === 200 &&
        Object.keys(authConfigJson).sort().join(",") === "kdf,salt" &&
        authConfigJson.salt === salt &&
        authConfigJson.kdf.iterations === KDF_ITERATIONS,
    );

    const loginNoOrigin = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
    });
    check("login sin Origin devuelve 403", loginNoOrigin.status === 403);

    const loginBadOrigin = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
      origin: "https://origen-malicioso.example",
    });
    check("login con origen no permitido devuelve 403", loginBadOrigin.status === 403);

    const sessionWrongOrigin = await send("/api/admin/auth-config", {
      origin: "https://origen-malicioso.example",
    });
    check(
      "ruta admin con Origin no permitido devuelve 403",
      sessionWrongOrigin.status === 403,
    );

    const optionsAllowed = await send("/api/admin/login", {
      method: "OPTIONS",
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preflight admin permite credenciales y CSRF",
      optionsAllowed.status === 204 &&
        optionsAllowed.headers.get("access-control-allow-origin") === ALLOWED_ORIGIN &&
        optionsAllowed.headers.get("access-control-allow-credentials") === "true" &&
        optionsAllowed.headers.get("access-control-allow-methods") ===
          "GET, POST, PUT, PATCH, DELETE, OPTIONS" &&
        (optionsAllowed.headers.get("access-control-allow-headers") ?? "").includes(
          "X-CSRF-Token",
        ) &&
        (optionsAllowed.headers.get("vary") ?? "").includes("Origin"),
    );

    const optionsBad = await send("/api/admin/login", {
      method: "OPTIONS",
      origin: "https://origen-malicioso.example",
    });
    check(
      "preflight admin rechaza origen no permitido",
      optionsBad.status === 403 &&
        !optionsBad.headers.get("access-control-allow-origin") &&
        !optionsBad.headers.get("access-control-allow-credentials") &&
        !optionsBad.headers.get("access-control-allow-methods") &&
        !optionsBad.headers.get("access-control-allow-headers"),
    );

    const wrongLogin = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier: wrongVerifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.10",
    });
    check("login con verifier incorrecto devuelve 401", wrongLogin.status === 401);

    const loginResponse = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.10",
    });
    const loginJson = loginResponse.json();
    const cookie = extractSessionCookie(loginResponse);
    const setCookie = loginResponse.setCookies[0] ?? "";
    check(
      "login correcto devuelve sesión, CSRF y cookie segura",
      loginResponse.status === 200 &&
        Boolean(cookie) &&
        loginJson.user.username === TEST_USERNAME &&
        typeof loginJson.csrfToken === "string" &&
        loginJson.csrfToken.length > 20 &&
        setCookie.includes("HttpOnly") &&
        setCookie.includes("Path=/api/admin") &&
        setCookie.includes("SameSite=Lax") &&
        !setCookie.includes("Secure"),
    );
    const csrf = loginJson.csrfToken;

    const sessionGet = await send("/api/admin/session", {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "sesión autenticada se consulta y devuelve CORS con credenciales",
      sessionGet.status === 200 &&
        sessionGet.json().csrfToken === csrf &&
        sessionGet.headers.get("access-control-allow-origin") === ALLOWED_ORIGIN &&
        sessionGet.headers.get("access-control-allow-credentials") === "true",
    );

    const sessionNoCookie = await send("/api/admin/session", {
      origin: ALLOWED_ORIGIN,
    });
    check(
      "sesión sin cookie devuelve 401 y cookie expirada",
      sessionNoCookie.status === 401 &&
        sessionNoCookie.setCookies.some((header) => header.includes("Max-Age=0")),
    );

    const forgedCookie = await send("/api/admin/session", {
      cookie: `v1.${"A".repeat(43)}.${"B".repeat(43)}`,
      origin: ALLOWED_ORIGIN,
    });
    check("cookie de sesión falsificada devuelve 401", forgedCookie.status === 401);

    const settingsNoCsrf = await adminJson(
      "/api/admin/settings",
      "PUT",
      {
        name: "SBR Zonas Verdes",
        social: { instagram: "", facebook: "" },
      },
      { cookie },
    );
    check("operación unsafe sin CSRF devuelve 403", settingsNoCsrf.status === 403);

    const settingsBadCsrf = await adminJson(
      "/api/admin/settings",
      "PUT",
      {
        name: "SBR Zonas Verdes",
        social: { instagram: "", facebook: "" },
      },
      { cookie, csrf: "csrf-invalido" },
    );
    check("operación unsafe con CSRF inválido devuelve 403", settingsBadCsrf.status === 403);

    const settingsWrongOrigin = await send("/api/admin/settings", {
      method: "PUT",
      body: {
        name: "SBR Zonas Verdes",
        social: { instagram: "", facebook: "" },
      },
      cookie,
      csrf,
      origin: "https://origen-malicioso.example",
    });
    check(
      "operación unsafe con origen no permitido devuelve 403",
      settingsWrongOrigin.status === 403,
    );

    console.log("\n== Configuración del negocio ==");
    const adminSettings = await adminJson("/api/admin/settings", "GET", undefined, {
      cookie,
      csrf,
    });
    check(
      "admin lee configuración con youtube existente",
      adminSettings.status === 200 &&
        adminSettings.json().social.youtube === "https://www.youtube.com/@sbr-prueba",
    );

    const invalidSettingsEmail = await adminJson(
      "/api/admin/settings",
      "PUT",
      {
        name: "SBR Zonas Verdes",
        email: "no-es-email",
        social: { instagram: "", facebook: "" },
      },
      { cookie, csrf },
    );
    check("configuración rechaza email inválido", invalidSettingsEmail.status === 400);

    const updatedSettings = await adminJson(
      "/api/admin/settings",
      "PUT",
      {
        name: "SBR Zonas Verdes Prueba",
        phone: "+34 600 111 222",
        whatsapp: "+34 600 111 222",
        email: "contacto@prueba.test",
        address: "Calle Prueba 1",
        serviceArea: "Elche y alrededores",
        social: {
          instagram: "https://instagram.com/sbr-prueba",
          facebook: "https://facebook.com/sbr-prueba",
        },
      },
      { cookie, csrf },
    );
    const updatedSettingsJson = updatedSettings.json();
    check(
      "configuración se guarda preservando youtube",
      updatedSettings.status === 200 &&
        updatedSettingsJson.name === "SBR Zonas Verdes Prueba" &&
        updatedSettingsJson.email === "contacto@prueba.test" &&
        updatedSettingsJson.social.instagram === "https://instagram.com/sbr-prueba" &&
        updatedSettingsJson.social.facebook === "https://facebook.com/sbr-prueba" &&
        updatedSettingsJson.social.youtube === "https://www.youtube.com/@sbr-prueba",
    );
    const publicSettingsAfter = await send("/api/settings");
    check(
      "settings público refleja cambios",
      publicSettingsAfter.json().name === "SBR Zonas Verdes Prueba" &&
        publicSettingsAfter.json().social.youtube === "https://www.youtube.com/@sbr-prueba",
    );

    console.log("\n== Subida de medios del Home ==");
    const uploadHeroPng = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const heroPng = uploadHeroPng.json();
    check(
      "subida PNG válida al hero",
      uploadHeroPng.status === 201 &&
        heroPng.key.startsWith("home/hero/") &&
        heroPng.key.endsWith(".png") &&
        heroPng.mediaType === "image" &&
        heroPng.size === media.png.length,
    );

    const uploadHeroJpeg = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.jpeg,
      "image/jpeg",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const heroJpeg = uploadHeroJpeg.json();
    check(
      "subida JPEG válida al hero",
      uploadHeroJpeg.status === 201 && heroJpeg.key.endsWith(".jpg"),
    );

    const uploadHeroGif = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.gif,
      "image/gif",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("subida GIF válida", uploadHeroGif.status === 201);

    const uploadHeroWebp = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.webp,
      "image/webp",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("subida WebP válida", uploadHeroWebp.status === 201);

    const uploadHeroAvif = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.avif,
      "image/avif",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("subida AVIF válida", uploadHeroAvif.status === 201);

    const uploadHomeVideo = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.mp4,
      "video/mp4",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "Home rechaza subida de video",
      uploadHomeVideo.status === 415,
    );

    const uploadMismatch = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.jpeg,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "rechaza contenido que no coincide con MIME declarado",
      uploadMismatch.status === 415,
    );

    const uploadBadType = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      Buffer.from("<svg></svg>"),
      "image/svg+xml",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("rechaza tipo no permitido", uploadBadType.status === 415);

    const oversizedPng = Buffer.alloc(10 * 1024 * 1024 + 1);
    media.png.copy(oversizedPng);
    const uploadOversized = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      oversizedPng,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("rechaza imagen mayor a 10 MB", uploadOversized.status === 413);

    const uploadMissingScope = await mediaUpload(
      "/api/admin/media?section=hero",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("rechaza subida sin scope válido", uploadMissingScope.status === 400);

    const publicHomeImage = await send(heroPng.url);
    check(
      "imagen del Home se sirve públicamente",
      publicHomeImage.status === 200 &&
        publicHomeImage.headers.get("content-type")?.startsWith("image/png") &&
        publicHomeImage.buffer.equals(media.png),
    );

    const uploadAboutJpg = await mediaUpload(
      "/api/admin/media?scope=home&section=about",
      media.jpeg,
      "image/jpeg",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const aboutJpg = uploadAboutJpg.json();
    check("subida de imagen para Nosotros", uploadAboutJpg.status === 201);

    const uploadSharedPng = await mediaUpload(
      "/api/admin/media?scope=home&section=services",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const sharedPng = uploadSharedPng.json();
    check("subida de imagen compartida para servicios", uploadSharedPng.status === 201);

    const uploadServiceWebp = await mediaUpload(
      "/api/admin/media?scope=home&section=services",
      media.webp,
      "image/webp",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const serviceWebp = uploadServiceWebp.json();
    check("subida de imagen WebP para servicios", uploadServiceWebp.status === 201);

    console.log("\n== Secciones del Home ==");
    const updatedHero = await adminJson(
      "/api/admin/home/hero",
      "PUT",
      {
        title: "Título Hero Prueba",
        description: "Descripción Hero Prueba",
        buttonText: "Escribinos",
        buttonLink: "#contacto",
        slides: [{ image: heroPng.key, alt: "Slide de prueba" }],
      },
      { cookie, csrf },
    );
    check(
      "actualiza Hero con slider",
      updatedHero.status === 200 &&
        updatedHero.json().title === "Título Hero Prueba" &&
        updatedHero.json().slides[0].image === heroPng.key &&
        updatedHero.json().buttonLink === "#contacto",
    );

    const invalidHeroKey = await adminJson(
      "/api/admin/home/hero",
      "PUT",
      {
        title: "Título",
        description: "Descripción",
        buttonText: "Botón",
        slides: [{ image: "home/hero/no-existe.png", alt: "" }],
      },
      { cookie, csrf },
    );
    check("Hero rechaza imágenes inexistentes", invalidHeroKey.status === 400);

    const heroPublic = await send("/api/home/hero");
    check(
      "Hero público refleja cambios",
      heroPublic.status === 200 && heroPublic.json().slides[0].image === heroPng.key,
    );

    const replaceHero = await adminJson(
      "/api/admin/home/hero",
      "PUT",
      {
        title: "Título Hero Prueba",
        description: "Descripción Hero Prueba",
        buttonText: "Escribinos",
        buttonLink: "#contacto",
        slides: [{ image: heroJpeg.key, alt: "Slide reemplazado" }],
      },
      { cookie, csrf },
    );
    check("reemplaza imagen del slider", replaceHero.status === 200);
    const oldHeroPublic = await send(heroPng.url);
    check(
      "imagen reemplazada del Hero se elimina de R2",
      oldHeroPublic.status === 404,
    );

    const updateAbout = await adminJson(
      "/api/admin/home/about",
      "PUT",
      {
        title: "Nosotros Prueba",
        description: "Descripción de Nosotros",
        image: sharedPng.key,
      },
      { cookie, csrf },
    );
    check(
      "actualiza Nosotros con imagen",
      updateAbout.status === 200 && updateAbout.json().image === sharedPng.key,
    );

    const updateServices = await adminJson(
      "/api/admin/home/services",
      "PUT",
      {
        title: "Servicios Prueba",
        description: "Descripción de Servicios",
        items: [
          {
            title: "Servicio 1",
            description: "Descripción 1",
            image: sharedPng.key,
            imageAlt: "Imagen compartida",
          },
          {
            title: "Servicio 2",
            description: "Descripción 2",
            image: serviceWebp.key,
            imageAlt: "Imagen de servicio",
          },
        ],
      },
      { cookie, csrf },
    );
    check(
      "actualiza Servicios con lista e imágenes",
      updateServices.status === 200 && updateServices.json().items.length === 2,
    );

    const removeSharedFromAbout = await adminJson(
      "/api/admin/home/about",
      "PUT",
      {
        title: "Nosotros Prueba",
        description: "Descripción de Nosotros",
        image: null,
      },
      { cookie, csrf },
    );
    check("quita imagen de Nosotros", removeSharedFromAbout.status === 200);
    const sharedStillReferenced = await send(sharedPng.url);
    check(
      "no elimina de R2 una clave aún referenciada en otra sección",
      sharedStillReferenced.status === 200,
    );

    const removeSharedFromServices = await adminJson(
      "/api/admin/home/services",
      "PUT",
      {
        title: "Servicios Prueba",
        description: "Descripción de Servicios",
        items: [
          {
            title: "Servicio 2",
            description: "Descripción 2",
            image: serviceWebp.key,
            imageAlt: "Imagen de servicio",
          },
        ],
      },
      { cookie, csrf },
    );
    check("actualiza Servicios sin imagen compartida", removeSharedFromServices.status === 200);
    const sharedDeleted = await send(sharedPng.url);
    check(
      "elimina de R2 la clave al quedar sin referencias",
      sharedDeleted.status === 404,
    );

    const updateBenefits = await adminJson(
      "/api/admin/home/benefits",
      "PUT",
      {
        title: "Beneficios Prueba",
        description: "Descripción de Beneficios",
        items: [
          { title: "Beneficio 1", description: "Detalle 1", icon: "FiShield" },
          { title: "Beneficio 2", description: "Detalle 2" },
        ],
      },
      { cookie, csrf },
    );
    check(
      "actualiza Beneficios con iconos por elemento",
      updateBenefits.status === 200 &&
        updateBenefits.json().items.length === 2 &&
        updateBenefits.json().items[0].icon === "FiShield" &&
        updateBenefits.json().items[1].icon === "FiCheckCircle",
    );

    const rereadBenefits = await adminJson(
      "/api/admin/home/benefits",
      "GET",
      undefined,
      { cookie, csrf },
    );
    check(
      "admin relee los iconos guardados de Beneficios",
      rereadBenefits.status === 200 &&
        rereadBenefits.json().items[0].icon === "FiShield" &&
        rereadBenefits.json().items[1].icon === "FiCheckCircle",
    );

    const publicBenefits = await send("/api/home/benefits");
    check(
      "Beneficios público expone los iconos guardados",
      publicBenefits.status === 200 &&
        publicBenefits.json().items[0].icon === "FiShield" &&
        publicBenefits.json().items[1].icon === "FiCheckCircle",
    );

    const invalidBenefitIcon = await adminJson(
      "/api/admin/home/benefits",
      "PUT",
      {
        title: "Beneficios Prueba",
        description: "Descripción de Beneficios",
        items: [
          {
            title: "Beneficio inválido",
            description: "Detalle inválido",
            icon: "FiInexistente",
          },
        ],
      },
      { cookie, csrf },
    );
    check(
      "Beneficios rechaza identificadores de icono inválidos",
      invalidBenefitIcon.status === 400,
    );

    const updateContact = await adminJson(
      "/api/admin/home/contact",
      "PUT",
      {
        title: "Contacto Prueba",
        description: "Descripción de Contacto",
        buttonText: "Enviar mensaje",
      },
      { cookie, csrf },
    );
    check(
      "actualiza Contacto",
      updateContact.status === 200 &&
        updateContact.json().buttonText === "Enviar mensaje",
    );

    const updateFooter = await adminJson(
      "/api/admin/home/footer",
      "PUT",
      {
        description: "Descripción del footer",
        links: [
          { label: "Inicio", url: "/" },
          { label: "Externo", url: "https://example.com" },
        ],
      },
      { cookie, csrf },
    );
    check(
      "actualiza Footer",
      updateFooter.status === 200 && updateFooter.json().links.length === 2,
    );

    const invalidFooterLink = await adminJson(
      "/api/admin/home/footer",
      "PUT",
      {
        description: "Descripción del footer",
        links: [{ label: "Malo", url: "javascript:alert(1)" }],
      },
      { cookie, csrf },
    );
    check("Footer rechaza enlaces javascript:", invalidFooterLink.status === 400);

    const invalidSection = await adminJson(
      "/api/admin/home/desconocida",
      "PUT",
      { title: "x" },
      { cookie, csrf },
    );
    check("sección desconocida devuelve 404", invalidSection.status === 404);

    const allHome = await adminJson("/api/admin/home", "GET", undefined, {
      cookie,
      csrf,
    });
    check(
      "admin home devuelve todas las secciones actualizadas",
      allHome.status === 200 &&
        allHome.json().services.items.length === 1 &&
        allHome.json().contact.title === "Contacto Prueba" &&
        allHome.json().footer.links.length === 2,
    );

    const uploadStray = await mediaUpload(
      "/api/admin/media?scope=home&section=hero",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const stray = uploadStray.json();
    check("subida de imagen temporal", uploadStray.status === 201);

    const cleanup = await adminJson(
      "/api/admin/media/cleanup",
      "POST",
      { keys: [stray.key, heroJpeg.key] },
      { cookie, csrf },
    );
    check(
      "cleanup elimina solo claves sin referencias",
      cleanup.status === 200 &&
        cleanup.json().deleted.includes(stray.key) &&
        !cleanup.json().deleted.includes(heroJpeg.key),
    );
    const strayPublic = await send(stray.url);
    const heroJpegPublic = await send(heroJpeg.url);
    check(
      "cleanup borra clave suelta y conserva la referenciada",
      strayPublic.status === 404 && heroJpegPublic.status === 200,
    );

    const invalidCleanupKey = await adminJson(
      "/api/admin/media/cleanup",
      "POST",
      { keys: ["../invalida"] },
      { cookie, csrf },
    );
    check("cleanup rechaza claves inválidas", invalidCleanupKey.status === 400);

    console.log("\n== Trabajos y multimedia ==");
    const invalidWork = await adminJson(
      "/api/admin/works",
      "POST",
      { title: "" },
      { cookie, csrf },
    );
    check("crear trabajo sin título devuelve 400", invalidWork.status === 400);

    const createdWork = await adminJson(
      "/api/admin/works",
      "POST",
      { title: "Trabajo Prueba", description: "Descripción del trabajo" },
      { cookie, csrf },
    );
    const work = createdWork.json();
    const workId = work.id;
    check(
      "crea trabajo como borrador",
      createdWork.status === 201 &&
        work.status === "draft" &&
        work.media.length === 0 &&
        work.title === "Trabajo Prueba",
    );

    const publicAfterCreate = await send("/api/works");
    check(
      "borrador no aparece en trabajos públicos",
      !publicAfterCreate.json().some((item) => item.id === workId),
    );

    const uploadWorkImage = await mediaUpload(
      `/api/admin/works/${workId}/media`,
      media.jpeg,
      "image/jpeg",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const workWithImage = uploadWorkImage.json();
    const imageMedia = workWithImage.media.at(-1);
    check(
      "sube imagen JPEG a trabajo",
      uploadWorkImage.status === 201 &&
        workWithImage.media.length === 1 &&
        imageMedia.media_type === "image" &&
        imageMedia.position === 1,
    );

    const previewWithoutAuth = await send(imageMedia.url, {
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preview de medio de trabajo requiere sesión",
      previewWithoutAuth.status === 401,
    );
    const previewWithAuth = await send(imageMedia.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preview autenticado de imagen de trabajo",
      previewWithAuth.status === 200 &&
        previewWithAuth.headers.get("content-type")?.startsWith("image/jpeg") &&
        previewWithAuth.headers.get("cache-control") === "private, no-store",
    );

    const uploadWorkMp4 = await mediaUpload(
      `/api/admin/works/${workId}/media`,
      media.mp4,
      "video/mp4",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const workWithMp4 = uploadWorkMp4.json();
    const mp4Media = workWithMp4.media.at(-1);
    check(
      "sube video MP4 a trabajo",
      uploadWorkMp4.status === 201 &&
        workWithMp4.media.length === 2 &&
        mp4Media.media_type === "video",
    );

    const uploadWorkWebm = await mediaUpload(
      `/api/admin/works/${workId}/media`,
      media.webm,
      "video/webm",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const workWithWebm = uploadWorkWebm.json();
    const webmMedia = workWithWebm.media.at(-1);
    check(
      "sube video WebM a trabajo",
      uploadWorkWebm.status === 201 &&
        workWithWebm.media.length === 3 &&
        webmMedia.media_type === "video",
    );

    const workBadMime = await mediaUpload(
      `/api/admin/works/${workId}/media`,
      media.webm,
      "video/mp4",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("trabajo rechaza video con MIME incorrecto", workBadMime.status === 415);

    const workBadType = await mediaUpload(
      `/api/admin/works/${workId}/media`,
      Buffer.from("<svg></svg>"),
      "image/svg+xml",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("trabajo rechaza formato no permitido", workBadType.status === 415);

    const altUpdate = await adminJson(
      `/api/admin/works/${workId}/media/${imageMedia.id}`,
      "PATCH",
      { altText: "Imagen del trabajo" },
      { cookie, csrf },
    );
    check(
      "actualiza texto alternativo de medio",
      altUpdate.status === 200 &&
        altUpdate.json().media.find((item) => item.id === imageMedia.id).alt_text ===
          "Imagen del trabajo",
    );

    const badReorder = await adminJson(
      `/api/admin/works/${workId}/media/order`,
      "PUT",
      { mediaIds: [imageMedia.id, imageMedia.id] },
      { cookie, csrf },
    );
    check("reorder rechaza ids duplicados", badReorder.status === 400);

    const reorder = await adminJson(
      `/api/admin/works/${workId}/media/order`,
      "PUT",
      {
        mediaIds: [webmMedia.id, imageMedia.id, mp4Media.id],
      },
      { cookie, csrf },
    );
    const reordered = reorder.json();
    check(
      "reordena multimedia de trabajo",
      reorder.status === 200 &&
        reordered.media.map((item) => item.id).join(",") ===
          [webmMedia.id, imageMedia.id, mp4Media.id].join(",") &&
        reordered.media.every((item, index) => item.position === index + 1),
    );

    const replaceImage = await mediaUpload(
      `/api/admin/works/${workId}/media/${imageMedia.id}/replace`,
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const replacedWork = replaceImage.json();
    const replacedMedia = replacedWork.media.find((item) => item.position === 2);
    check(
      "reemplaza medio conservando posición y alt",
      replaceImage.status === 200 &&
        replacedMedia &&
        replacedMedia.id !== imageMedia.id &&
        replacedMedia.media_type === "image" &&
        replacedMedia.alt_text === "Imagen del trabajo" &&
        replacedWork.media.length === 3,
    );
    const oldPreview = await send(imageMedia.url, { cookie, origin: ALLOWED_ORIGIN });
    check("preview del medio reemplazado devuelve 404", oldPreview.status === 404);

    const updateWork = await adminJson(
      `/api/admin/works/${workId}`,
      "PATCH",
      {
        title: "Trabajo Actualizado",
        description: "",
        status: "published",
      },
      { cookie, csrf },
    );
    const publishedWork = updateWork.json();
    check(
      "publica y actualiza trabajo",
      updateWork.status === 200 &&
        publishedWork.status === "published" &&
        publishedWork.title === "Trabajo Actualizado" &&
        publishedWork.description === null,
    );

    const publicWorksAfter = await send("/api/works");
    const publicPublished = publicWorksAfter
      .json()
      .find((item) => item.id === workId);
    check(
      "trabajo publicado aparece en API pública con medios ordenados",
      publicWorksAfter.status === 200 &&
        Boolean(publicPublished) &&
        publicPublished.media.length === 3 &&
        publicPublished.media[0].id === webmMedia.id &&
        publicPublished.media[1].id === replacedMedia.id &&
        publicPublished.media[1].alt_text === "Imagen del trabajo",
    );

    const publicVideo = await send(publicPublished.media[0].url);
    check(
      "video público de trabajo se sirve correctamente",
      publicVideo.status === 200 &&
        publicVideo.headers.get("content-type")?.startsWith("video/webm"),
    );
    const publicReplacedImage = await send(publicPublished.media[1].url);
    check(
      "imagen pública reemplazada conserva contenido",
      publicReplacedImage.status === 200 &&
        publicReplacedImage.headers.get("content-type")?.startsWith("image/png") &&
        publicReplacedImage.buffer.equals(media.png),
    );

    const unpublishWork = await adminJson(
      `/api/admin/works/${workId}`,
      "PATCH",
      { status: "draft" },
      { cookie, csrf },
    );
    check("despublica trabajo", unpublishWork.status === 200 && unpublishWork.json().status === "draft");
    const publicAfterUnpublish = await send("/api/works");
    check(
      "trabajo despublicado desaparece del sitio público",
      !publicAfterUnpublish.json().some((item) => item.id === workId),
    );
    const mediaAfterUnpublish = await send(publicPublished.media[0].url);
    check("medio de trabajo despublicado devuelve 404 público", mediaAfterUnpublish.status === 404);

    const deleteWebm = await adminJson(
      `/api/admin/works/${workId}/media/${webmMedia.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check(
      "elimina un medio del trabajo",
      deleteWebm.status === 200 && deleteWebm.json().media.length === 2,
    );

    const unknownWork = await adminJson(
      "/api/admin/works/no-existe",
      "GET",
      undefined,
      { cookie, csrf },
    );
    check("trabajo inexistente devuelve 404", unknownWork.status === 404);

    const deleteWork = await adminJson(
      `/api/admin/works/${workId}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check("elimina trabajo", deleteWork.status === 204);
    const deletedWorkGet = await adminJson(
      `/api/admin/works/${workId}`,
      "GET",
      undefined,
      { cookie, csrf },
    );
    check("trabajo eliminado devuelve 404", deletedWorkGet.status === 404);

    console.log("\n== Galería independiente ==");
    const publicGalleryInitial = await send("/api/gallery", {
      origin: ALLOWED_ORIGIN,
    });
    const publicGalleryInitialJson = publicGalleryInitial.json();
    check(
      "galería pública inicia con textos por defecto y sin elementos",
      publicGalleryInitial.status === 200 &&
        typeof publicGalleryInitialJson.title === "string" &&
        publicGalleryInitialJson.title.length > 0 &&
        typeof publicGalleryInitialJson.description === "string" &&
        publicGalleryInitialJson.description.length > 0 &&
        Array.isArray(publicGalleryInitialJson.items) &&
        publicGalleryInitialJson.items.length === 0 &&
        publicGalleryInitial.headers.get("access-control-allow-origin") ===
          ALLOWED_ORIGIN,
    );

    const galleryWithoutAuth = await send("/api/admin/gallery", {
      origin: ALLOWED_ORIGIN,
    });
    check("galería admin sin sesión devuelve 401", galleryWithoutAuth.status === 401);

    const gallerySettingsNoCsrf = await adminJson(
      "/api/admin/gallery/settings",
      "PUT",
      { title: "Galería Prueba", description: "Descripción de prueba" },
      { cookie },
    );
    check(
      "galería admin sin CSRF devuelve 403",
      gallerySettingsNoCsrf.status === 403,
    );

    const adminGalleryInitial = await adminJson(
      "/api/admin/gallery",
      "GET",
      undefined,
      { cookie, csrf },
    );
    check(
      "admin lee galería vacía con textos por defecto",
      adminGalleryInitial.status === 200 &&
        adminGalleryInitial.json().title === publicGalleryInitialJson.title &&
        adminGalleryInitial.json().description ===
          publicGalleryInitialJson.description &&
        adminGalleryInitial.json().items.length === 0,
    );

    const invalidGallerySettings = await adminJson(
      "/api/admin/gallery/settings",
      "PUT",
      { title: "", description: "Descripción" },
      { cookie, csrf },
    );
    check(
      "galería rechaza título vacío en textos",
      invalidGallerySettings.status === 400,
    );

    const updatedGallerySettings = await adminJson(
      "/api/admin/gallery/settings",
      "PUT",
      {
        title: "Galería de Prueba",
        description: "Trabajos y espacios verdes de prueba.",
      },
      { cookie, csrf },
    );
    const publicGalleryWithSettings = await send("/api/gallery");
    check(
      "textos de galería se guardan y reflejan públicamente",
      updatedGallerySettings.status === 200 &&
        updatedGallerySettings.json().title === "Galería de Prueba" &&
        publicGalleryWithSettings.status === 200 &&
        publicGalleryWithSettings.json().title === "Galería de Prueba" &&
        publicGalleryWithSettings.json().description ===
          "Trabajos y espacios verdes de prueba.",
    );

    const uploadGalleryImage = await mediaUpload(
      `/api/admin/gallery/items?title=${encodeURIComponent(
        "Imagen Principal",
      )}&description=${encodeURIComponent("Descripción de la imagen")}`,
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const galleryImage = uploadGalleryImage.json();
    check(
      "sube imagen a galería como borrador",
      uploadGalleryImage.status === 201 &&
        galleryImage.id.startsWith("gallery-") &&
        galleryImage.title === "Imagen Principal" &&
        galleryImage.description === "Descripción de la imagen" &&
        galleryImage.media_type === "image" &&
        galleryImage.status === "draft" &&
        galleryImage.position === 1 &&
        galleryImage.url.includes(`/api/admin/gallery/items/${galleryImage.id}/media`),
    );

    const uploadGalleryVideo = await mediaUpload(
      `/api/admin/gallery/items?title=${encodeURIComponent("Video Principal")}`,
      media.mp4,
      "video/mp4",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const galleryVideo = uploadGalleryVideo.json();
    check(
      "sube video MP4 a galería como borrador",
      uploadGalleryVideo.status === 201 &&
        galleryVideo.media_type === "video" &&
        galleryVideo.status === "draft" &&
        galleryVideo.position === 2,
    );

    const uploadUntitledGalleryImage = await mediaUpload(
      "/api/admin/gallery/items",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const untitledGalleryImage = uploadUntitledGalleryImage.json();
    check(
      "sube imagen a galería sin título obligatorio",
      uploadUntitledGalleryImage.status === 201 &&
        untitledGalleryImage.title === "" &&
        untitledGalleryImage.media_type === "image" &&
        untitledGalleryImage.status === "draft",
    );
    const deleteUntitledGalleryImage = await adminJson(
      `/api/admin/gallery/items/${untitledGalleryImage.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check(
      "elimina imagen sin título de galería",
      deleteUntitledGalleryImage.status === 204,
    );

    const galleryTitleTooLong = await mediaUpload(
      `/api/admin/gallery/items?title=${"x".repeat(151)}`,
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "galería rechaza título de elemento mayor a 150 caracteres",
      galleryTitleTooLong.status === 400,
    );

    const galleryMismatch = await mediaUpload(
      "/api/admin/gallery/items?title=Archivo%20Invalido",
      media.jpeg,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "galería rechaza contenido que no coincide con el MIME declarado",
      galleryMismatch.status === 415,
    );

    const galleryVideoMismatch = await mediaUpload(
      "/api/admin/gallery/items?title=Video%20Invalido",
      media.webm,
      "video/mp4",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "galería rechaza video con formato real distinto al declarado",
      galleryVideoMismatch.status === 415,
    );

    const galleryBadType = await mediaUpload(
      "/api/admin/gallery/items?title=Formato%20Invalido",
      Buffer.from("<svg></svg>"),
      "image/svg+xml",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check("galería rechaza formato no permitido", galleryBadType.status === 415);

    const galleryOversizedImage = await mediaUpload(
      "/api/admin/gallery/items?title=Imagen%20Grande",
      oversizedPng,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "galería rechaza imagen mayor a 10 MB",
      galleryOversizedImage.status === 413,
    );

    const publicGalleryWithDrafts = await send("/api/gallery");
    const galleryImagePublicUrl = `${baseUrl}/api/gallery/media/${encodeURIComponent(
      galleryImage.id,
    )}`;
    const galleryVideoPublicUrl = `${baseUrl}/api/gallery/media/${encodeURIComponent(
      galleryVideo.id,
    )}`;
    const galleryImagePublicDraft = await send(galleryImagePublicUrl);
    check(
      "borradores de galería no se exponen públicamente",
      publicGalleryWithDrafts.status === 200 &&
        publicGalleryWithDrafts.json().items.length === 0 &&
        galleryImagePublicDraft.status === 404,
    );

    const galleryPreviewWithoutAuth = await send(galleryImage.url, {
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preview de galería requiere sesión",
      galleryPreviewWithoutAuth.status === 401,
    );

    const galleryPreviewWithAuth = await send(galleryImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preview autenticado de imagen de galería",
      galleryPreviewWithAuth.status === 200 &&
        galleryPreviewWithAuth.headers.get("content-type")?.startsWith("image/png") &&
        galleryPreviewWithAuth.headers.get("cache-control") === "private, no-store" &&
        galleryPreviewWithAuth.buffer.equals(media.png),
    );

    const galleryEmptyPatch = await adminJson(
      `/api/admin/gallery/items/${galleryImage.id}`,
      "PATCH",
      {},
      { cookie, csrf },
    );
    check(
      "galería rechaza actualización sin cambios",
      galleryEmptyPatch.status === 400,
    );

    const galleryEmptyTitle = await adminJson(
      `/api/admin/gallery/items/${galleryImage.id}`,
      "PATCH",
      { title: "" },
      { cookie, csrf },
    );
    check(
      "permite quitar el título de una imagen",
      galleryEmptyTitle.status === 200 && galleryEmptyTitle.json().title === "",
    );

    const galleryEmptyVideoTitle = await adminJson(
      `/api/admin/gallery/items/${galleryVideo.id}`,
      "PATCH",
      { title: "   " },
      { cookie, csrf },
    );
    check(
      "galería sigue exigiendo título para videos",
      galleryEmptyVideoTitle.status === 400,
    );

    const galleryInvalidStatus = await adminJson(
      `/api/admin/gallery/items/${galleryImage.id}`,
      "PATCH",
      { status: "archivado" },
      { cookie, csrf },
    );
    check(
      "galería rechaza estado inválido",
      galleryInvalidStatus.status === 400,
    );

    const galleryMissingUpdate = await adminJson(
      "/api/admin/gallery/items/gallery-no-existe",
      "PATCH",
      { title: "No existe" },
      { cookie, csrf },
    );
    check(
      "actualizar elemento inexistente de galería devuelve 404",
      galleryMissingUpdate.status === 404,
    );

    const publishGalleryImage = await adminJson(
      `/api/admin/gallery/items/${galleryImage.id}`,
      "PATCH",
      {
        title: "Imagen Actualizada",
        description: "Descripción actualizada",
        status: "published",
      },
      { cookie, csrf },
    );
    check(
      "edita y publica imagen de galería",
      publishGalleryImage.status === 200 &&
        publishGalleryImage.json().title === "Imagen Actualizada" &&
        publishGalleryImage.json().description === "Descripción actualizada" &&
        publishGalleryImage.json().status === "published",
    );

    const publicGalleryWithImage = await send("/api/gallery");
    const publicGalleryImage = publicGalleryWithImage
      .json()
      .items.find((item) => item.id === galleryImage.id);
    check(
      "imagen publicada aparece en galería pública",
      publicGalleryWithImage.status === 200 &&
        publicGalleryWithImage.json().items.length === 1 &&
        publicGalleryImage?.title === "Imagen Actualizada" &&
        publicGalleryImage?.description === "Descripción actualizada" &&
        publicGalleryImage?.media_type === "image" &&
        publicGalleryImage?.url === galleryImagePublicUrl,
    );

    const publicGalleryImageFile = await send(galleryImagePublicUrl);
    check(
      "imagen pública de galería se sirve completa",
      publicGalleryImageFile.status === 200 &&
        publicGalleryImageFile.headers.get("content-type")?.startsWith("image/png") &&
        publicGalleryImageFile.headers.get("cache-control") ===
          "public, max-age=3600" &&
        publicGalleryImageFile.headers.get("accept-ranges") === "bytes" &&
        publicGalleryImageFile.buffer.equals(media.png),
    );

    const imageRange = await send(galleryImagePublicUrl, {
      headers: { Range: "bytes=0-7" },
    });
    check(
      "imagen pública de galería responde Range 206",
      imageRange.status === 206 &&
        imageRange.headers.get("content-range") ===
          `bytes 0-7/${media.png.length}` &&
        imageRange.headers.get("accept-ranges") === "bytes" &&
        imageRange.buffer.equals(media.png.subarray(0, 8)),
    );

    const invalidImageRange = await send(galleryImagePublicUrl, {
      headers: { Range: `bytes=${media.png.length}-` },
    });
    check(
      "rango inválido de galería responde 416 con total",
      invalidImageRange.status === 416 &&
        invalidImageRange.headers.get("content-range") ===
          `bytes */${media.png.length}` &&
        invalidImageRange.headers.get("accept-ranges") === "bytes",
    );

    const publishGalleryVideo = await adminJson(
      `/api/admin/gallery/items/${galleryVideo.id}`,
      "PATCH",
      { status: "published" },
      { cookie, csrf },
    );
    const publicGalleryWithVideo = await send("/api/gallery");
    check(
      "video publicado aparece ordenado en galería pública",
      publishGalleryVideo.status === 200 &&
        publicGalleryWithVideo.status === 200 &&
        publicGalleryWithVideo
          .json()
          .items.map((item) => item.id)
          .join(",") === [galleryImage.id, galleryVideo.id].join(","),
    );

    const publicGalleryVideoFile = await send(galleryVideoPublicUrl, {
      headers: { Range: "bytes=4-11" },
    });
    check(
      "video público de galería responde Range 206",
      publicGalleryVideoFile.status === 206 &&
        publicGalleryVideoFile.headers.get("content-type")?.startsWith("video/mp4") &&
        publicGalleryVideoFile.headers.get("content-range") ===
          `bytes 4-11/${media.mp4.length}` &&
        publicGalleryVideoFile.headers.get("content-length") === "8" &&
        publicGalleryVideoFile.buffer.equals(media.mp4.subarray(4, 12)),
    );

    const suffixVideoRange = await send(galleryVideoPublicUrl, {
      headers: { Range: "bytes=-4" },
    });
    check(
      "rango sufijo de video de galería responde 206",
      suffixVideoRange.status === 206 &&
        suffixVideoRange.headers.get("content-range") ===
          `bytes ${media.mp4.length - 4}-${media.mp4.length - 1}/${media.mp4.length}` &&
        suffixVideoRange.buffer.equals(media.mp4.subarray(media.mp4.length - 4)),
    );

    const invalidVideoRange = await send(galleryVideoPublicUrl, {
      headers: { Range: "bytes=10-5" },
    });
    check(
      "rango invertido de video de galería responde 416",
      invalidVideoRange.status === 416 &&
        invalidVideoRange.headers.get("content-range") ===
          `bytes */${media.mp4.length}`,
    );

    const uploadGalleryDraft = await mediaUpload(
      `/api/admin/gallery/items?title=${encodeURIComponent("Borrador WebM")}`,
      media.webm,
      "video/webm",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const galleryDraft = uploadGalleryDraft.json();
    check(
      "sube video WebM a galería como borrador",
      uploadGalleryDraft.status === 201 &&
        galleryDraft.media_type === "video" &&
        galleryDraft.status === "draft" &&
        galleryDraft.position === 3,
    );

    const publicGalleryWithDraftItem = await send("/api/gallery");
    const draftGalleryPublicUrl = `${baseUrl}/api/gallery/media/${encodeURIComponent(
      galleryDraft.id,
    )}`;
    const draftGalleryPublicFile = await send(draftGalleryPublicUrl);
    const draftGalleryPreview = await send(galleryDraft.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "elemento borrador queda fuera del sitio pero visible en admin",
      publicGalleryWithDraftItem.json().items.length === 2 &&
        !publicGalleryWithDraftItem
          .json()
          .items.some((item) => item.id === galleryDraft.id) &&
        draftGalleryPublicFile.status === 404 &&
        draftGalleryPreview.status === 200 &&
        draftGalleryPreview.buffer.equals(media.webm),
    );

    const duplicateGalleryOrder = await adminJson(
      "/api/admin/gallery/items/order",
      "PUT",
      { itemIds: [galleryImage.id, galleryImage.id, galleryVideo.id] },
      { cookie, csrf },
    );
    check(
      "reorder de galería rechaza ids duplicados",
      duplicateGalleryOrder.status === 400,
    );

    const missingGalleryOrder = await adminJson(
      "/api/admin/gallery/items/order",
      "PUT",
      { itemIds: [galleryImage.id, galleryVideo.id] },
      { cookie, csrf },
    );
    check(
      "reorder de galería rechaza ids faltantes",
      missingGalleryOrder.status === 409,
    );

    const unknownGalleryOrder = await adminJson(
      "/api/admin/gallery/items/order",
      "PUT",
      {
        itemIds: [galleryImage.id, galleryVideo.id, "gallery-no-existe"],
      },
      { cookie, csrf },
    );
    check(
      "reorder de galería rechaza ids desconocidos",
      unknownGalleryOrder.status === 409,
    );

    const reorderedGallery = await adminJson(
      "/api/admin/gallery/items/order",
      "PUT",
      {
        itemIds: [galleryVideo.id, galleryDraft.id, galleryImage.id],
      },
      { cookie, csrf },
    );
    const publicReorderedGallery = await send("/api/gallery");
    check(
      "reorder de galería actualiza posiciones y orden público",
      reorderedGallery.status === 200 &&
        reorderedGallery
          .json()
          .items.map((item) => item.id)
          .join(",") ===
          [galleryVideo.id, galleryDraft.id, galleryImage.id].join(",") &&
        reorderedGallery
          .json()
          .items.every((item, index) => item.position === index + 1) &&
        publicReorderedGallery
          .json()
          .items.map((item) => item.id)
          .join(",") === [galleryVideo.id, galleryImage.id].join(","),
    );

    const unpublishGalleryVideo = await adminJson(
      `/api/admin/gallery/items/${galleryVideo.id}`,
      "PATCH",
      { status: "draft" },
      { cookie, csrf },
    );
    const publicGalleryAfterUnpublish = await send("/api/gallery");
    const publicVideoAfterUnpublish = await send(galleryVideoPublicUrl);
    const adminVideoAfterUnpublish = await send(galleryVideo.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "despublicar elemento lo quita del sitio sin borrar su archivo",
      unpublishGalleryVideo.status === 200 &&
        unpublishGalleryVideo.json().status === "draft" &&
        !publicGalleryAfterUnpublish
          .json()
          .items.some((item) => item.id === galleryVideo.id) &&
        publicVideoAfterUnpublish.status === 404 &&
        adminVideoAfterUnpublish.status === 200,
    );

    const deleteGalleryDraft = await adminJson(
      `/api/admin/gallery/items/${galleryDraft.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    const deletedDraftPreview = await send(galleryDraft.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    const deleteMissingGalleryItem = await adminJson(
      `/api/admin/gallery/items/${galleryDraft.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check(
      "elimina elemento de galería y su preview devuelve 404",
      deleteGalleryDraft.status === 204 &&
        deletedDraftPreview.status === 404 &&
        deleteMissingGalleryItem.status === 404,
    );

    const cleanupGalleryKey = await adminJson(
      "/api/admin/media/cleanup",
      "POST",
      { keys: ["gallery/images/clave-inexistente.png"] },
      { cookie, csrf },
    );
    check(
      "cleanup acepta claves del prefijo gallery/",
      cleanupGalleryKey.status === 200 &&
        cleanupGalleryKey
          .json()
          .deleted.includes("gallery/images/clave-inexistente.png"),
    );

    const deleteGalleryImage = await adminJson(
      `/api/admin/gallery/items/${galleryImage.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    const deletedGalleryImagePublic = await send(galleryImagePublicUrl);
    check(
      "elimina imagen publicada de galería y deja de servirse",
      deleteGalleryImage.status === 204 &&
        deletedGalleryImagePublic.status === 404,
    );

    const deleteGalleryVideo = await adminJson(
      `/api/admin/gallery/items/${galleryVideo.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    const adminGalleryFinal = await adminJson(
      "/api/admin/gallery",
      "GET",
      undefined,
      { cookie, csrf },
    );
    const publicGalleryFinal = await send("/api/gallery");
    check(
      "galería queda vacía tras eliminar sus elementos",
      deleteGalleryVideo.status === 204 &&
        publicGalleryFinal.status === 200 &&
        publicGalleryFinal.json().items.length === 0 &&
        adminGalleryFinal.status === 200 &&
        adminGalleryFinal.json().items.length === 0,
    );

    const adminWorksAfterGallery = await adminJson(
      "/api/admin/works",
      "GET",
      undefined,
      { cookie, csrf },
    );
    const publicWorksAfterGallery = await send("/api/works");
    check(
      "galería no interfiere con trabajos ni otras secciones",
      adminWorksAfterGallery.status === 200 &&
        Array.isArray(adminWorksAfterGallery.json()) &&
        !adminWorksAfterGallery
          .json()
          .some((item) => String(item.id).startsWith("gallery-")) &&
        publicWorksAfterGallery.status === 200 &&
        Array.isArray(publicWorksAfterGallery.json()) &&
        publicWorksAfterGallery.json().length === 0,
    );

    console.log("\n== Secciones adicionales de Nosotros ==");
    const publicSectionsInitial = await send(
      "/api/content-sections?page=about&slot=after-intro",
      { origin: ALLOWED_ORIGIN },
    );
    check(
      "secciones públicas inician vacías con CORS público sin credenciales",
      publicSectionsInitial.status === 200 &&
        Array.isArray(publicSectionsInitial.json()) &&
        publicSectionsInitial.json().length === 0 &&
        publicSectionsInitial.headers.get("access-control-allow-origin") ===
          ALLOWED_ORIGIN &&
        publicSectionsInitial.headers.get("access-control-allow-credentials") ===
          null,
    );

    const invalidPublicSections = await send(
      "/api/content-sections?page=about&slot=desconocido",
    );
    check(
      "punto de inserción público no habilitado devuelve 400",
      invalidPublicSections.status === 400,
    );

    const sectionsAdminNoAuth = await send(
      "/api/admin/content-sections?page=about",
      { origin: ALLOWED_ORIGIN },
    );
    check(
      "secciones admin sin sesión devuelve 401",
      sectionsAdminNoAuth.status === 401,
    );

    const sectionsAdminNoCsrf = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección sin CSRF",
        description: "Debe rechazarse",
      },
      { cookie },
    );
    check(
      "secciones admin sin CSRF devuelve 403",
      sectionsAdminNoCsrf.status === 403,
    );

    const adminSectionsInitial = await adminJson(
      "/api/admin/content-sections?page=about",
      "GET",
      undefined,
      { cookie, csrf },
    );
    check(
      "admin recibe configuración de puntos habilitados para Nosotros",
      adminSectionsInitial.status === 200 &&
        adminSectionsInitial.json().page_key === "about" &&
        adminSectionsInitial.json().slots.length === 1 &&
        adminSectionsInitial.json().slots[0].key === "after-intro" &&
        typeof adminSectionsInitial.json().slots[0].label === "string" &&
        adminSectionsInitial.json().slots[0].label.length > 0 &&
        Array.isArray(adminSectionsInitial.json().sections) &&
        adminSectionsInitial.json().sections.length === 0,
    );

    const invalidSectionsPage = await adminJson(
      "/api/admin/content-sections?page=home",
      "GET",
      undefined,
      { cookie, csrf },
    );
    check(
      "admin rechaza páginas sin puntos habilitados",
      invalidSectionsPage.status === 400,
    );

    const invalidSectionSlot = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-hero",
        title: "Sección inválida",
        description: "Punto no habilitado",
      },
      { cookie, csrf },
    );
    check(
      "crear sección en un punto no habilitado devuelve 400",
      invalidSectionSlot.status === 400,
    );

    const missingSectionTitle = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "   ",
        description: "Descripción válida",
      },
      { cookie, csrf },
    );
    const missingSectionDescription = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Título válido",
        description: "   ",
      },
      { cookie, csrf },
    );
    check(
      "título y descripción son obligatorios",
      missingSectionTitle.status === 400 &&
        missingSectionDescription.status === 400,
    );

    const invalidPresentation = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección inválida",
        description: "Presentación no permitida",
        presentation: "card",
      },
      { cookie, csrf },
    );
    check(
      "rechaza presentación distinta de plain o surface",
      invalidPresentation.status === 400,
    );

    const invalidSectionImageKey = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección inválida",
        description: "Imagen de otro ámbito",
        image_key: "home/hero/clave.png",
      },
      { cookie, csrf },
    );
    check(
      "rechaza imagen fuera del prefijo sections/about/",
      invalidSectionImageKey.status === 400,
    );

    const uploadSectionBadScope = await mediaUpload(
      "/api/admin/media?scope=sections&page=home",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    check(
      "rechaza subida de imagen de sección para página no habilitada",
      uploadSectionBadScope.status === 400,
    );

    const uploadSectionImage = await mediaUpload(
      "/api/admin/media?scope=sections&page=about",
      media.png,
      "image/png",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const sectionImage = uploadSectionImage.json();
    check(
      "sube imagen de sección con prefijo y devuelve preview admin",
      uploadSectionImage.status === 201 &&
        sectionImage.key.startsWith("sections/about/") &&
        sectionImage.mediaType === "image" &&
        sectionImage.url.includes("/api/admin/media?key="),
    );

    const sectionPreviewNoAuth = await send(sectionImage.url, {
      origin: ALLOWED_ORIGIN,
    });
    const sectionPreviewWithAuth = await send(sectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preview admin de imagen de sección requiere sesión y sirve el archivo",
      sectionPreviewNoAuth.status === 401 &&
        sectionPreviewWithAuth.status === 200 &&
        sectionPreviewWithAuth.buffer.equals(media.png),
    );

    const createSectionDraft = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección de prueba",
        description: "Descripción inicial de la sección.",
        image_key: sectionImage.key,
        image_alt: "Imagen inicial",
        media_position: "right",
        text_alignment: "left",
        presentation: "surface",
      },
      { cookie, csrf },
    );
    const sectionDraft = createSectionDraft.json();
    check(
      "crea sección oculta por defecto con imagen",
      createSectionDraft.status === 201 &&
        sectionDraft.status === "draft" &&
        sectionDraft.position === 1 &&
        sectionDraft.page_key === "about" &&
        sectionDraft.slot_key === "after-intro" &&
        sectionDraft.image_key === sectionImage.key &&
        sectionDraft.image_url.includes("/api/admin/media?key=") &&
        sectionDraft.image_alt === "Imagen inicial" &&
        sectionDraft.media_position === "right" &&
        sectionDraft.presentation === "surface",
    );

    const publicAfterSectionDraft = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    const publicSectionMediaDraft = await send(
      `/api/content-sections/media/${encodeURIComponent(sectionDraft.id)}`,
    );
    check(
      "sección borrador y su imagen no aparecen en la web pública",
      publicAfterSectionDraft.status === 200 &&
        publicAfterSectionDraft.json().length === 0 &&
        publicSectionMediaDraft.status === 404,
    );

    const cleanupReferencedSectionKey = await adminJson(
      "/api/admin/media/cleanup",
      "POST",
      { keys: [sectionImage.key] },
      { cookie, csrf },
    );
    const sectionPreviewAfterCleanup = await send(sectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "cleanup no borra una imagen referenciada por una sección",
      cleanupReferencedSectionKey.status === 200 &&
        !cleanupReferencedSectionKey
          .json()
          .deleted.includes(sectionImage.key) &&
        sectionPreviewAfterCleanup.status === 200,
    );

    const duplicateSectionImage = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección duplicada",
        description: "Intenta reutilizar la misma imagen.",
        image_key: sectionImage.key,
      },
      { cookie, csrf },
    );
    const sectionPreviewAfterDuplicate = await send(sectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "rechaza reutilizar una imagen ya asociada sin borrar el objeto",
      duplicateSectionImage.status === 409 &&
        sectionPreviewAfterDuplicate.status === 200,
    );

    const publishSection = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "PATCH",
      { status: "published" },
      { cookie, csrf },
    );
    const publicAfterSectionPublish = await send(
      "/api/content-sections?page=about&slot=after-intro",
      { origin: ALLOWED_ORIGIN },
    );
    const publishedSection = publicAfterSectionPublish.json()[0];
    const publicSectionMediaPublished = await send(publishedSection.image_url, {
      origin: ALLOWED_ORIGIN,
    });
    check(
      "publicar sección la muestra en el punto público con su imagen",
      publishSection.status === 200 &&
        publishSection.json().status === "published" &&
        publicAfterSectionPublish.status === 200 &&
        publicAfterSectionPublish.json().length === 1 &&
        publishedSection.id === sectionDraft.id &&
        publishedSection.title === "Sección de prueba" &&
        publishedSection.description ===
          "Descripción inicial de la sección." &&
        publishedSection.image_url.includes(
          `/api/content-sections/media/${encodeURIComponent(sectionDraft.id)}?v=`,
        ) &&
        publishedSection.image_alt === "Imagen inicial" &&
        publishedSection.media_position === "right" &&
        publishedSection.presentation === "surface" &&
        publicSectionMediaPublished.status === 200 &&
        publicSectionMediaPublished.buffer.equals(media.png) &&
        publicSectionMediaPublished.headers.get("access-control-allow-origin") ===
          ALLOWED_ORIGIN,
    );

    const uploadSectionReplacement = await mediaUpload(
      "/api/admin/media?scope=sections&page=about",
      media.jpeg,
      "image/jpeg",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const sectionReplacement = uploadSectionReplacement.json();
    check(
      "sube imagen de reemplazo para la sección",
      uploadSectionReplacement.status === 201 &&
        sectionReplacement.key.startsWith("sections/about/") &&
        sectionReplacement.key !== sectionImage.key,
    );

    const editSection = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "PATCH",
      {
        title: "Sección editada",
        description: "Descripción actualizada de la sección.",
        image_key: sectionReplacement.key,
        image_alt: "Imagen editada",
        media_position: "left",
        text_alignment: "center",
        presentation: "plain",
      },
      { cookie, csrf },
    );
    const oldSectionImagePreview = await send(sectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    const newSectionImagePreview = await send(sectionReplacement.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    const publicAfterSectionEdit = await send(
      "/api/content-sections?page=about&slot=after-intro",
      { origin: ALLOWED_ORIGIN },
    );
    const editedPublicSection = publicAfterSectionEdit.json()[0];
    check(
      "editar contenido e imagen actualiza la sección y borra la imagen anterior",
      editSection.status === 200 &&
        editSection.json().title === "Sección editada" &&
        editSection.json().description ===
          "Descripción actualizada de la sección." &&
        editSection.json().image_key === sectionReplacement.key &&
        editSection.json().image_alt === "Imagen editada" &&
        editSection.json().media_position === "left" &&
        editSection.json().text_alignment === "center" &&
        editSection.json().presentation === "plain" &&
        editSection.json().status === "published" &&
        oldSectionImagePreview.status === 404 &&
        newSectionImagePreview.status === 200 &&
        publicAfterSectionEdit.status === 200 &&
        editedPublicSection?.title === "Sección editada" &&
        editedPublicSection?.description ===
          "Descripción actualizada de la sección." &&
        editedPublicSection?.image_alt === "Imagen editada" &&
        editedPublicSection?.media_position === "left" &&
        editedPublicSection?.text_alignment === "center" &&
        editedPublicSection?.presentation === "plain",
    );

    const hideSection = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "PATCH",
      { status: "draft" },
      { cookie, csrf },
    );
    const publicAfterSectionHide = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    const publicSectionMediaHidden = await send(
      `/api/content-sections/media/${encodeURIComponent(sectionDraft.id)}`,
    );
    const adminSectionPreviewHidden = await send(sectionReplacement.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "ocultar sección la quita del público sin borrar su imagen",
      hideSection.status === 200 &&
        hideSection.json().status === "draft" &&
        publicAfterSectionHide.json().length === 0 &&
        publicSectionMediaHidden.status === 404 &&
        adminSectionPreviewHidden.status === 200,
    );

    const showSectionAgain = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "PATCH",
      { status: "published" },
      { cookie, csrf },
    );
    const publicAfterSectionShow = await send(
      "/api/content-sections?page=about&slot=after-intro",
      { origin: ALLOWED_ORIGIN },
    );
    const publicSectionMediaShown = await send(
      `/api/content-sections/media/${encodeURIComponent(sectionDraft.id)}`,
      { origin: ALLOWED_ORIGIN },
    );
    check(
      "volver a mostrar la sección la publica nuevamente",
      showSectionAgain.status === 200 &&
        showSectionAgain.json().status === "published" &&
        publicAfterSectionShow.json().length === 1 &&
        publicAfterSectionShow.json()[0].id === sectionDraft.id &&
        publicSectionMediaShown.status === 200 &&
        publicSectionMediaShown.buffer.equals(media.jpeg),
    );

    const uploadSecondSectionImage = await mediaUpload(
      "/api/admin/media?scope=sections&page=about",
      media.webp,
      "image/webp",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const secondSectionImage = uploadSecondSectionImage.json();
    const createSecondSection = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Segunda sección",
        description: "Se crea después de la primera.",
        image_key: secondSectionImage.key,
        presentation: "plain",
      },
      { cookie, csrf },
    );
    const secondSection = createSecondSection.json();
    check(
      "crea segunda sección oculta con la posición siguiente",
      createSecondSection.status === 201 &&
        secondSection.status === "draft" &&
        secondSection.position === 2,
    );

    const publishSecondSection = await adminJson(
      `/api/admin/content-sections/${secondSection.id}`,
      "PATCH",
      { status: "published" },
      { cookie, csrf },
    );
    const publicAfterSecondPublish = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    check(
      "secciones publicadas se muestran en orden de creación",
      publishSecondSection.status === 200 &&
        publicAfterSecondPublish.status === 200 &&
        publicAfterSecondPublish
          .json()
          .map((item) => item.id)
          .join(",") === [sectionDraft.id, secondSection.id].join(","),
    );

    const createTextOnlySection = await adminJson(
      "/api/admin/content-sections",
      "POST",
      {
        page_key: "about",
        slot_key: "after-intro",
        title: "Sección solo texto",
        description: "No incluye imagen.",
      },
      { cookie, csrf },
    );
    const textOnlySection = createTextOnlySection.json();
    check(
      "permite crear sección sin imagen",
      createTextOnlySection.status === 201 &&
        textOnlySection.status === "draft" &&
        textOnlySection.image_key === null &&
        textOnlySection.image_url === null,
    );

    const deleteTextOnlySection = await adminJson(
      `/api/admin/content-sections/${textOnlySection.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check(
      "elimina sección sin imagen",
      deleteTextOnlySection.status === 204,
    );

    const deleteSecondSection = await adminJson(
      `/api/admin/content-sections/${secondSection.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    const deletedSecondSectionImage = await send(secondSectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    const publicAfterSecondDelete = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    check(
      "eliminar sección quita el registro y limpia su imagen en R2",
      deleteSecondSection.status === 204 &&
        deletedSecondSectionImage.status === 404 &&
        publicAfterSecondDelete.status === 200 &&
        publicAfterSecondDelete
          .json()
          .map((item) => item.id)
          .join(",") === sectionDraft.id,
    );

    const deleteFirstSection = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    const deletedFirstSectionImage = await send(sectionReplacement.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    const publicAfterAllSectionsDeleted = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    const adminAfterAllSectionsDeleted = await adminJson(
      "/api/admin/content-sections?page=about",
      "GET",
      undefined,
      { cookie, csrf },
    );
    const deleteMissingSection = await adminJson(
      `/api/admin/content-sections/${sectionDraft.id}`,
      "DELETE",
      undefined,
      { cookie, csrf },
    );
    check(
      "eliminar la última sección deja la página vacía y limpia su imagen",
      deleteFirstSection.status === 204 &&
        deletedFirstSectionImage.status === 404 &&
        publicAfterAllSectionsDeleted.status === 200 &&
        publicAfterAllSectionsDeleted.json().length === 0 &&
        adminAfterAllSectionsDeleted.status === 200 &&
        adminAfterAllSectionsDeleted.json().sections.length === 0 &&
        deleteMissingSection.status === 404,
    );

    const uploadStraySectionImage = await mediaUpload(
      "/api/admin/media?scope=sections&page=about",
      media.gif,
      "image/gif",
      { cookie, csrf, origin: ALLOWED_ORIGIN },
    );
    const straySectionImage = uploadStraySectionImage.json();
    const cleanupStraySectionImage = await adminJson(
      "/api/admin/media/cleanup",
      "POST",
      { keys: [straySectionImage.key] },
      { cookie, csrf },
    );
    const straySectionPreview = await send(straySectionImage.url, {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "cleanup acepta y elimina imágenes sections/ sin referencias",
      cleanupStraySectionImage.status === 200 &&
        cleanupStraySectionImage.json().deleted.includes(straySectionImage.key) &&
        straySectionPreview.status === 404,
    );

    const contentSectionsAfterCleanup = await send(
      "/api/content-sections?page=about&slot=after-intro",
    );
    check(
      "las secciones adicionales no interfieren con el resto del sitio",
      contentSectionsAfterCleanup.status === 200 &&
        contentSectionsAfterCleanup.json().length === 0 &&
        adminWorksAfterGallery.status === 200,
    );

    console.log("\n== Rate limit de login ==");
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const failed = await send("/api/admin/login", {
        method: "POST",
        body: { username: "ratelimit", verifier: wrongVerifier },
        origin: ALLOWED_ORIGIN,
        ip: "203.0.113.50",
      });
      check(`intento fallido ${attempt} devuelve 401`, failed.status === 401);
    }
    const blocked = await send("/api/admin/login", {
      method: "POST",
      body: { username: "ratelimit", verifier: wrongVerifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.50",
    });
    const retryAfter = Number(blocked.headers.get("retry-after"));
    check(
      "sexto intento devuelve 429 con Retry-After",
      blocked.status === 429 &&
        Number.isFinite(retryAfter) &&
        retryAfter > 0 &&
        retryAfter <= 15 * 60,
    );
    const blockedCorrect = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.50",
    });
    check(
      "IP bloqueada no puede iniciar sesión ni con credenciales válidas",
      blockedCorrect.status === 429,
    );
    const otherIpLogin = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.51",
    });
    check("otra IP puede iniciar sesión", otherIpLogin.status === 200);

    console.log("\n== Logout y revocación ==");
    const loginForLogout = await send("/api/admin/login", {
      method: "POST",
      body: { username: TEST_USERNAME, verifier },
      origin: ALLOWED_ORIGIN,
      ip: "203.0.113.11",
    });
    const cookieForLogout = extractSessionCookie(loginForLogout);
    const csrfForLogout = loginForLogout.json().csrfToken;
    check("segunda sesión iniciada", loginForLogout.status === 200 && Boolean(cookieForLogout));

    const logoutNoCsrf = await send("/api/admin/logout", {
      method: "POST",
      cookie: cookieForLogout,
      origin: ALLOWED_ORIGIN,
    });
    check("logout sin CSRF devuelve 403", logoutNoCsrf.status === 403);

    const logoutResponse = await send("/api/admin/logout", {
      method: "POST",
      cookie: cookieForLogout,
      csrf: csrfForLogout,
      origin: ALLOWED_ORIGIN,
    });
    check(
      "logout devuelve 204 y expira cookie",
      logoutResponse.status === 204 &&
        logoutResponse.setCookies.some(
          (header) =>
            header.startsWith("sbr_admin_session=;") && header.includes("Max-Age=0"),
        ),
    );
    const sessionAfterLogout = await send("/api/admin/session", {
      cookie: cookieForLogout,
      origin: ALLOWED_ORIGIN,
    });
    check("sesión revocada en D1 devuelve 401", sessionAfterLogout.status === 401);

    console.log("\n== Expiración de sesión ==");
    await stopDev();
    const sessionParts = cookie.split(".");
    const sessionId = sessionParts[1];
    const sessionHash = await sha256Base64Url(`session:v1:${sessionId}`);
    runWrangler([
      "d1",
      "execute",
      DB_NAME,
      "--local",
      "--persist-to",
      persistDir,
      "--config",
      CONFIG_PATH,
      "--command",
      `UPDATE admin_sessions SET expires_at = 1 WHERE id = ${sqlString(sessionHash)};`,
    ]);
    await startDev({ withSecret: true });
    const expiredSession = await send("/api/admin/session", {
      cookie,
      origin: ALLOWED_ORIGIN,
    });
    check("sesión expirada en D1 devuelve 401", expiredSession.status === 401);

    if (!existsSync(path.join(root, "worker", ".dev.vars"))) {
      console.log("\n== SESSION_SECRET ausente ==");
      await stopDev();
      await startDev({ withSecret: false });
      const configNoSecret = await send("/api/admin/auth-config");
      const loginNoSecret = await send("/api/admin/login", {
        method: "POST",
        body: { username: TEST_USERNAME, verifier },
        origin: ALLOWED_ORIGIN,
        ip: "203.0.113.12",
      });
      check(
        "auth-config sigue disponible sin secreto",
        configNoSecret.status === 200,
      );
      check(
        "login devuelve 503 si falta SESSION_SECRET",
        loginNoSecret.status === 503,
      );
    }

    console.log(`\n${passed} verificaciones completadas correctamente.`);
  } catch (error) {
    if (serverLogs) {
      console.error(`\n--- Logs de Wrangler ---\n${serverLogs}`);
    }
    throw error;
  } finally {
    await stopDev();

    if (!process.env.KEEP_ADMIN_TEST_STATE) {
      rmSync(persistDir, { recursive: true, force: true });
    } else {
      console.log(`Estado temporal conservado en: ${persistDir}`);
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
