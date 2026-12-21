import crypto from "crypto";

/**
 * Hash & verifikasi PIN berbasis Node.js scrypt (format `scrypt$<saltHex>$<hashHex>`).
 * Kompatibel penuh dengan `functions/src/auth/verifyCashierPin.ts` serta PIN legacy plaintext.
 */
export function hashPinScrypt(rawPin: string): string {
  const clean = String(rawPin || "").trim();
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(clean, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function isHashedPin(pin?: string | null): boolean {
  return Boolean(pin && String(pin).startsWith("scrypt$"));
}

export function verifyPinMatch(inputPin: string, storedPin: string): boolean {
  const cleanInput = String(inputPin || "").trim();
  const cleanStored = String(storedPin || "").trim();
  if (!cleanInput || !cleanStored) return false;

  if (cleanStored.startsWith("scrypt$")) {
    const parts = cleanStored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, storedHex] = parts;
    try {
      const derived = crypto.scryptSync(cleanInput, salt, 32);
      const expected = Buffer.from(storedHex, "hex");
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  const a = Buffer.from(cleanInput, "utf8");
  const b = Buffer.from(cleanStored, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
