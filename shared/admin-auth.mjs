export const KDF_VERSION = 1;
export const KDF_ITERATIONS = 600_000;
export const KDF_HASH = "SHA-256";
export const SALT_BYTES = 16;
export const VERIFIER_BYTES = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const encoder = new TextEncoder();

export function getPasswordValidationError(password) {
  if (typeof password !== "string" || password.length === 0) {
    return "La contraseña es obligatoria.";
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    return `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`;
  }

  return null;
}

export function getKdfParams(version = KDF_VERSION) {
  if (version !== KDF_VERSION) {
    throw new Error("Versión de derivación no soportada");
  }

  return {
    version: KDF_VERSION,
    algorithm: "PBKDF2-HMAC-SHA-256",
    hash: KDF_HASH,
    iterations: KDF_ITERATIONS,
  };
}

export function bytesToBase64Url(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function base64UrlToBytes(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Valor base64url inválido");
  }

  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

export function generateSalt() {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
}

export async function deriveVerifier(
  password,
  salt,
  iterations = KDF_ITERATIONS,
) {
  const validationError = getPasswordValidationError(password);

  if (validationError) {
    throw new Error(validationError);
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: KDF_HASH,
      salt: base64UrlToBytes(salt),
      iterations,
    },
    key,
    VERIFIER_BYTES * 8,
  );

  return bytesToBase64Url(new Uint8Array(bits));
}

export async function hashVerifier(verifier) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`sbr-admin-verifier-v1:${verifier}`),
  );

  return bytesToBase64Url(new Uint8Array(digest));
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") {
    return false;
  }

  let leftBytes;
  let rightBytes;

  try {
    leftBytes = base64UrlToBytes(left);
    rightBytes = base64UrlToBytes(right);
  } catch {
    return false;
  }

  if (leftBytes.length !== rightBytes.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < leftBytes.length; index += 1) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }

  return difference === 0;
}
