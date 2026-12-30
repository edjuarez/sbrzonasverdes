import type { Env } from "../env";
import { HttpError, jsonResponse, readJsonBody } from "./http";
import {
  asRecord,
  emailValue,
  linkValue,
  optionalString,
  requiredString,
} from "./validation";

interface SettingsRow {
  content: string;
}

async function readBusinessSettings(env: Env) {
  const row = await env.DB.prepare(
    "SELECT content FROM site_settings WHERE setting_key = 'business'",
  ).first<SettingsRow>();

  if (!row) {
    throw new HttpError(404, "Configuración no encontrada");
  }

  try {
    return JSON.parse(row.content) as Record<string, unknown>;
  } catch {
    throw new HttpError(500, "La configuración está dañada");
  }
}

export async function handleGetSettings(env: Env) {
  return jsonResponse(await readBusinessSettings(env));
}

export async function handleUpdateSettings(request: Request, env: Env) {
  const body = asRecord(await readJsonBody(request));
  const existing = await readBusinessSettings(env);
  const existingSocial =
    existing.social && typeof existing.social === "object" && !Array.isArray(existing.social)
      ? (existing.social as Record<string, unknown>)
      : {};
  const inputSocial = asRecord(body.social ?? {}, "Las redes sociales");

  const updated = {
    ...existing,
    name: requiredString(body.name, "El nombre del negocio", 150),
    phone: optionalString(body.phone, "El teléfono", 50),
    whatsapp: optionalString(body.whatsapp, "El WhatsApp", 50),
    email: emailValue(body.email, "El email"),
    address: optionalString(body.address, "La dirección", 300),
    serviceArea: optionalString(body.serviceArea, "La zona de servicio", 150),
    social: {
      ...existingSocial,
      instagram: linkValue(inputSocial.instagram, "Instagram", { allowEmpty: true }),
      facebook: linkValue(inputSocial.facebook, "Facebook", { allowEmpty: true }),
    },
  };

  await env.DB.prepare(
    `INSERT INTO site_settings (setting_key, content, updated_at)
     VALUES ('business', ?, CURRENT_TIMESTAMP)
     ON CONFLICT(setting_key) DO UPDATE SET
       content = excluded.content,
       updated_at = CURRENT_TIMESTAMP`,
  )
    .bind(JSON.stringify(updated))
    .run();

  return jsonResponse(updated);
}
