import { createHash, createHmac, randomBytes } from "node:crypto";

// Ambiguous characters (0/O, 1/I) are excluded so codes can be read from a label.
const TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomString(alphabet: string, length: number): string {
  let result = "";
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  while (result.length < length) {
    for (const byte of randomBytes(length)) {
      if (byte < limit) result += alphabet[byte % alphabet.length];
      if (result.length === length) break;
    }
  }
  return result;
}

/** Public identifier: 14 chars from a 57-symbol alphabet (~81 bits). */
export function generateToken(): string {
  return randomString(TOKEN_ALPHABET, 14);
}

/** One-time activation code, displayed as XXXX-XXXX-XX. */
export function generateActivationCode(): string {
  const raw = randomString(CODE_ALPHABET, 10);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

export function normalizeActivationCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, "");
}

/**
 * HMAC-SHA256 of the normalized code, keyed with the server-only pepper.
 *
 * The pepper is a parameter so this module stays pure: callers must pass
 * env.activationPepper explicitly. The stored digest is never fed back through this
 * function — verification hashes the customer's code exactly once.
 */
export function hashActivationCode(input: string, pepper: string): string {
  if (!pepper) throw new Error("Activation pepper is not configured.");
  return createHmac("sha256", pepper).update(normalizeActivationCode(input)).digest("hex");
}

export function hashIp(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}
