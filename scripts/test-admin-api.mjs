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
        !publicCors.headers.get("access-control-allow-credentials"),
    );
    const publicOptions = await send("/api/home", {
      method: "OPTIONS",
      origin: ALLOWED_ORIGIN,
    });
    check(
      "preflight público responde 204",
      publicOptions.status === 204 &&
        publicOptions.headers.get("access-control-allow-methods") === "GET, OPTIONS",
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
        (optionsAllowed.headers.get("access-control-allow-headers") ?? "").includes(
          "X-CSRF-Token",
        ),
    );

    const optionsBad = await send("/api/admin/login", {
      method: "OPTIONS",
      origin: "https://origen-malicioso.example",
    });
    check(
      "preflight admin rechaza origen no permitido",
      optionsBad.status === 403 && !optionsBad.headers.get("access-control-allow-origin"),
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
          { title: "Beneficio 1", description: "Detalle 1" },
          { title: "Beneficio 2", description: "Detalle 2" },
        ],
      },
      { cookie, csrf },
    );
    check(
      "actualiza Beneficios",
      updateBenefits.status === 200 && updateBenefits.json().items.length === 2,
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
