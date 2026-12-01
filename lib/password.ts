import crypto from "crypto";

const SCRYPT_PREFIX = "scrypt";
const KEY_LENGTH = 64;

/**
 * Genera un hash seguro usando scrypt con salt aleatorio de 16 bytes.
 * Formato: scrypt:<salt_hex>:<hash_hex>
 */
export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, KEY_LENGTH).toString("hex");
  return `${SCRYPT_PREFIX}:${salt}:${derived}`;
}

/**
 * Indica si la cadena almacenada ya corresponde a un hash scrypt válido.
 */
export function isPasswordHashed(stored?: string | null): boolean {
  if (!stored) return false;
  const parts = stored.split(":");
  return parts.length === 3 && parts[0] === SCRYPT_PREFIX && parts[1].length > 0 && parts[2].length > 0;
}

/**
 * Verifica una contraseña en texto plano contra el valor almacenado.
 * Soporta hashes scrypt y comparación constante para registros heredados sin migrar.
 */
export function verifyPassword(plainPassword: string, stored?: string | null): boolean {
  if (!plainPassword || !stored) return false;

  if (isPasswordHashed(stored)) {
    const [, salt, hashHex] = stored.split(":");
    try {
      const expected = Buffer.from(hashHex, "hex");
      const actual = crypto.scryptSync(plainPassword, salt, KEY_LENGTH);
      if (expected.length !== actual.length) return false;
      return crypto.timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  // Compatibilidad temporal para registros heredados previos a la migración de hash
  const a = Buffer.from(plainPassword, "utf8");
  const b = Buffer.from(stored, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
