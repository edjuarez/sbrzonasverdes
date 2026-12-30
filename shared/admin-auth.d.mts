export const KDF_VERSION: number;
export const KDF_ITERATIONS: number;
export const KDF_HASH: string;
export const SALT_BYTES: number;
export const VERIFIER_BYTES: number;
export const PASSWORD_MIN_LENGTH: number;
export const PASSWORD_MAX_LENGTH: number;

export interface KdfParams {
  version: number;
  algorithm: string;
  hash: string;
  iterations: number;
}

export function getKdfParams(version?: number): KdfParams;
export function bytesToBase64Url(bytes: Uint8Array): string;
export function base64UrlToBytes(value: string): Uint8Array;
export function generateSalt(): string;
export function getPasswordValidationError(password: string): string | null;
export function deriveVerifier(
  password: string,
  salt: string,
  iterations?: number,
): Promise<string>;
export function hashVerifier(verifier: string): Promise<string>;
export function constantTimeEqual(left: string, right: string): boolean;
