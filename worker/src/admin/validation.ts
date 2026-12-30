import type { Env } from "../env";
import { HttpError } from "./http";

export function asRecord(value: unknown, field = "contenido") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, `${field} inválido`);
  }

  return value as Record<string, unknown>;
}

export function requiredString(
  value: unknown,
  field: string,
  maxLength: number,
) {
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} es obligatorio`);
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw new HttpError(400, `${field} es obligatorio`);
  }

  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field} supera el máximo de ${maxLength} caracteres`);
  }

  return trimmed;
}

export function optionalString(
  value: unknown,
  field: string,
  maxLength: number,
) {
  if (value === undefined || value === null) {
    return "";
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `${field} inválido`);
  }

  const trimmed = value.trim();

  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field} supera el máximo de ${maxLength} caracteres`);
  }

  return trimmed;
}

export function arrayValue(value: unknown, field: string, maxItems: number) {
  if (!Array.isArray(value)) {
    throw new HttpError(400, `${field} debe ser una lista`);
  }

  if (value.length > maxItems) {
    throw new HttpError(400, `${field} supera el máximo de ${maxItems} elementos`);
  }

  return value;
}

function hasInvalidKeyCharacter(value: string) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);

    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }

  return value.includes("?") || value.includes("#");
}

export function mediaKey(
  value: unknown,
  field: string,
  options: { allowEmpty?: boolean; prefixes?: string[] } = {},
) {
  if (options.allowEmpty && (value === undefined || value === null || value === "")) {
    return null;
  }

  if (typeof value !== "string") {
    throw new HttpError(400, `${field} es obligatoria`);
  }

  const key = value.trim();
  const allowedPrefixes = options.prefixes ?? ["home/"];

  if (
    !key ||
    key.length > 512 ||
    key.includes("..") ||
    key.includes("\\") ||
    hasInvalidKeyCharacter(key) ||
    !allowedPrefixes.some((prefix) => key.startsWith(prefix)) ||
    key.endsWith("/")
  ) {
    throw new HttpError(400, `${field} no es una clave de medio válida`);
  }

  return key;
}

export async function assertMediaExists(
  env: Env,
  key: string,
  field: string,
) {
  const object = await env.MEDIA.head(key);

  if (!object) {
    throw new HttpError(400, `${field} no existe en el almacenamiento`);
  }
}

export function linkValue(
  value: unknown,
  field: string,
  options: { allowEmpty?: boolean; allowContactSchemes?: boolean } = {},
) {
  const trimmed = optionalString(value, field, 500);

  if (!trimmed) {
    if (options.allowEmpty ?? true) {
      return "";
    }

    throw new HttpError(400, `${field} es obligatorio`);
  }

  if (trimmed.startsWith("#")) {
    return trimmed;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  let url: URL;

  try {
    url = new URL(trimmed);
  } catch {
    throw new HttpError(400, `${field} no es una URL válida`);
  }

  const allowedProtocols = options.allowContactSchemes
    ? ["http:", "https:", "mailto:", "tel:"]
    : ["http:", "https:"];

  if (!allowedProtocols.includes(url.protocol)) {
    throw new HttpError(400, `${field} no es una URL válida`);
  }

  return trimmed;
}

export function emailValue(value: unknown, field: string) {
  const email = optionalString(value, field, 254);

  if (!email) {
    return "";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, `${field} no es un email válido`);
  }

  return email;
}
