import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  KDF_ITERATIONS,
  KDF_VERSION,
  PASSWORD_MIN_LENGTH,
  deriveVerifier,
  generateSalt,
  getPasswordValidationError,
  hashVerifier,
} from "../shared/admin-auth.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wranglerBin = path.join(root, "node_modules", "wrangler", "bin", "wrangler.js");
const DB_NAME = "sbr-zonas-verdes-db";
const CONFIG_PATH = "worker/wrangler.jsonc";
const SECRET_NAME = "SESSION_SECRET";

function parseArgs() {
  const args = process.argv.slice(2);
  const mode = args[0];
  const local = args.includes("--local");
  const remote = args.includes("--remote");
  const rotateSecret = args.includes("--rotate-secret");
  const getOption = (name) => {
    const index = args.indexOf(name);
    return index >= 0 && args[index + 1] ? args[index + 1] : null;
  };

  if (mode !== "setup" && mode !== "reset-password") {
    throw new Error("Uso: node scripts/admin-auth.mjs <setup|reset-password> <--local|--remote>");
  }

  if (local === remote) {
    throw new Error("Indicá exactamente un destino: --local o --remote");
  }

  if (!existsSync(wranglerBin)) {
    throw new Error("No se encontró Wrangler en node_modules. Ejecutá npm install.");
  }

  const persistTo = getOption("--persist-to");
  const devVars = getOption("--dev-vars");

  return {
    mode,
    local,
    remote,
    rotateSecret,
    persistTo: persistTo ? path.resolve(persistTo) : null,
    devVarsPath: devVars
      ? path.resolve(devVars)
      : path.join(root, "worker", ".dev.vars"),
  };
}

function wranglerArgs(args) {
  return [wranglerBin, ...args];
}

function runWrangler(args, options = {}) {
  const result = spawnSync(process.execPath, wranglerArgs(args), {
    cwd: root,
    encoding: "utf8",
    input: options.input,
    stdio: options.capture
      ? ["pipe", "pipe", "pipe"]
      : [options.input !== undefined ? "pipe" : "inherit", "inherit", "inherit"],
    maxBuffer: 20 * 1024 * 1024,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    if (options.capture) {
      if (options.showError) {
        process.stderr.write(result.stderr || "");
      }
      throw new Error(options.errorMessage ?? "Wrangler finalizó con error");
    }
    throw new Error(options.errorMessage ?? "Wrangler finalizó con error");
  }

  return result.stdout ?? "";
}

function parseJsonOutput(output) {
  const start = output.indexOf("[");
  const end = output.lastIndexOf("]");

  if (start === -1 || end === -1 || end < start) {
    throw new Error("No se pudo interpretar la respuesta de Wrangler");
  }

  return JSON.parse(output.slice(start, end + 1));
}

function targetFlags(options) {
  if (options.local) {
    return options.persistTo
      ? ["--local", "--persist-to", options.persistTo]
      : ["--local"];
  }

  return ["--remote"];
}

function applyMigrations(options) {
  console.log(`Aplicando migraciones en ${options.local ? "local" : "remoto"}...`);
  runWrangler([
    "d1",
    "migrations",
    "apply",
    DB_NAME,
    ...targetFlags(options),
    "--config",
    CONFIG_PATH,
  ]);
}

function readDevVars(filePath) {
  if (!existsSync(filePath)) {
    return "";
  }
  return readFileSync(filePath, "utf8");
}

function ensureLocalSecret(options) {
  const existing = readDevVars(options.devVarsPath);
  const hasSecret = existing
    .split(/\r?\n/)
    .some((line) => line.trim().startsWith(`${SECRET_NAME}=`));

  if (hasSecret && !options.rotateSecret) {
    console.log("SESSION_SECRET local ya existe; se conserva.");
    return;
  }

  const secret = randomBytes(48).toString("base64url");
  const lines = existing
    .split(/\r?\n/)
    .filter(
      (line) =>
        line.trim() && !line.trim().startsWith(`${SECRET_NAME}=`),
    );
  lines.push(`${SECRET_NAME}=${secret}`);
  writeFileSync(options.devVarsPath, `${lines.join("\n")}\n`, { mode: 0o600 });
  console.log(
    `SESSION_SECRET local generado y guardado en ${path.relative(root, options.devVarsPath) || options.devVarsPath}.`,
  );
}

function ensureRemoteSecret(options) {
  const listResult = spawnSync(
    process.execPath,
    wranglerArgs(["secret", "list", "--config", CONFIG_PATH, "--format", "json"]),
    {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  if (listResult.status !== 0) {
    throw new Error(
      "No se pudo consultar los secretos remotos. Verificá que el Worker ya esté desplegado y que Wrangler tenga sesión iniciada.",
    );
  }

  let secrets = [];
  try {
    secrets = parseJsonOutput(listResult.stdout);
  } catch {
    throw new Error("No se pudo interpretar la lista de secretos remotos.");
  }

  const exists = secrets.some((secret) => secret?.name === SECRET_NAME);

  if (exists && !options.rotateSecret) {
    console.log("SESSION_SECRET remoto ya existe; se conserva.");
    return;
  }

  const secret = randomBytes(48).toString("base64url");
  const result = spawnSync(
    process.execPath,
    wranglerArgs(["secret", "put", SECRET_NAME, "--config", CONFIG_PATH]),
    {
      cwd: root,
      encoding: "utf8",
      input: `${secret}\n`,
      stdio: ["pipe", "pipe", "pipe"],
    },
  );

  if (result.status !== 0) {
    throw new Error(
      "No se pudo guardar SESSION_SECRET en Cloudflare. Verificá el despliegue y la sesión de Wrangler.",
    );
  }

  console.log("SESSION_SECRET remoto generado y configurado en Cloudflare.");
}

function queryD1Json(options, sql) {
  const output = runWrangler(
    [
      "d1",
      "execute",
      DB_NAME,
      ...targetFlags(options),
      "--config",
      CONFIG_PATH,
      "--command",
      sql,
      "--json",
    ],
    { capture: true, errorMessage: "No se pudo consultar la base de datos" },
  );
  const parsed = parseJsonOutput(output);
  return parsed[0]?.results ?? [];
}

function executeSqlFile(options, sql) {
  const tempDirectory = mkdtempSync(path.join(tmpdir(), "sbr-admin-auth-"));
  const sqlFile = path.join(tempDirectory, "admin-auth.sql");

  try {
    writeFileSync(sqlFile, sql, { encoding: "utf8", mode: 0o600 });
    runWrangler(
      [
        "d1",
        "execute",
        DB_NAME,
        ...targetFlags(options),
        "--config",
        CONFIG_PATH,
        "--file",
        sqlFile,
      ],
      { capture: true, errorMessage: "No se pudo guardar el administrador" },
    );
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
}

function askVisible(question) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    let answered = false;

    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      resolve(answer);
    });

    rl.once("close", () => {
      if (!answered) {
        reject(new Error("Entrada cancelada"));
      }
    });
  });
}

function askHidden(question) {
  if (!process.stdin.isTTY) {
    return askVisible(question);
  }

  process.stdout.write(question);

  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    let value = "";
    let finished = false;

    const finish = (callback) => {
      if (finished) return;
      finished = true;
      stdin.removeListener("data", onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
      callback();
    };

    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          process.stdout.write("\n");
          finish(() => resolve(value));
          return;
        }

        if (char === "\u0003") {
          process.stdout.write("\n");
          finish(() => reject(new Error("Operación cancelada")));
          return;
        }

        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }

        if (char >= " ") {
          value += char;
          process.stdout.write("*");
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

async function promptPassword() {
  const password = await askHidden(
    `Contraseña (mínimo ${PASSWORD_MIN_LENGTH} caracteres): `,
  );
  const validationError = getPasswordValidationError(password);

  if (validationError) {
    throw new Error(validationError);
  }

  const confirmation = await askHidden("Repetí la contraseña: ");

  if (password !== confirmation) {
    throw new Error("Las contraseñas no coinciden.");
  }

  return password;
}

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function setupAdmin(options) {
  const rows = queryD1Json(options, "SELECT COUNT(*) AS total FROM admin_users");
  const count = Number(rows[0]?.total ?? 0);

  if (count > 0) {
    console.log("Ya existe un administrador. No se modificó.");
    return;
  }

  const rawUsername = await askVisible(
    "Usuario administrador (3-64 caracteres, letras, números, ._-): ",
  );
  const username = rawUsername.trim().toLowerCase();

  if (!/^[a-z0-9._-]{3,64}$/.test(username)) {
    throw new Error(
      "Usuario inválido. Usá entre 3 y 64 caracteres: letras minúsculas, números, punto, guion o guion bajo.",
    );
  }

  const password = await promptPassword();
  const salt = generateSalt();
  const verifier = await deriveVerifier(password, salt, KDF_ITERATIONS);
  const verifierHash = await hashVerifier(verifier);
  const now = Math.floor(Date.now() / 1000);

  executeSqlFile(
    options,
    `INSERT INTO admin_users
       (id, username, verifier_hash, salt, kdf_version, created_at, updated_at)
     VALUES
       (1, ${sqlString(username)}, ${sqlString(verifierHash)}, ${sqlString(salt)}, ${KDF_VERSION}, ${now}, ${now});`,
  );

  console.log(`Administrador "${username}" creado correctamente.`);
}

async function resetPassword(options) {
  const rows = queryD1Json(options, "SELECT username FROM admin_users WHERE id = 1");

  if (rows.length === 0) {
    throw new Error("No existe un administrador. Ejecutá primero auth:setup.");
  }

  const username = rows[0].username;
  console.log(`Restableciendo contraseña de "${username}".`);
  const password = await promptPassword();
  const salt = generateSalt();
  const verifier = await deriveVerifier(password, salt, KDF_ITERATIONS);
  const verifierHash = await hashVerifier(verifier);
  const now = Math.floor(Date.now() / 1000);

  executeSqlFile(
    options,
    `UPDATE admin_users
     SET verifier_hash = ${sqlString(verifierHash)},
         salt = ${sqlString(salt)},
         kdf_version = ${KDF_VERSION},
         updated_at = ${now}
     WHERE id = 1;
     DELETE FROM admin_sessions;`,
  );

  console.log("Contraseña actualizada y sesiones activas invalidadas.");
}

async function main() {
  const options = parseArgs();
  console.log(`Entorno: ${options.local ? "local" : "remoto"}`);
  applyMigrations(options);

  if (options.local) {
    ensureLocalSecret(options);
  } else {
    ensureRemoteSecret(options);
  }

  if (options.mode === "setup") {
    await setupAdmin(options);
  } else {
    await resetPassword(options);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Error inesperado");
    process.exitCode = 1;
  })
  .finally(() => {
    if (!process.stdin.destroyed) {
      process.stdin.destroy();
    }
  });
