/**
 * HMAC-SHA256 signing & verification untuk cookie `__plan` yang kompatibel
 * dengan Next.js Edge Runtime (`src/proxy.ts`) maupun Node.js Runtime (`/api/auth/session`).
 * Mencegah manipulasi role/tier/trial oleh client melalui DevTools.
 */

export interface SignedPlanPayload {
  userId: string;
  role: "owner" | "supervisor" | "cashier";
  tier: "basic" | "pro" | "enterprise";
  industry: string;
  isTrial: boolean;
  isActive: boolean;
  trialEndsAt: number;
  storeCode: string;
  updatedAt: number;
}

function getPlanCookieSecret(): string {
  const secret =
    process.env.PLAN_COOKIE_SECRET ||
    process.env.SESSION_COOKIE_SECRET ||
    process.env.MAYAR_WEBHOOK_SECRET_V2 ||
    process.env.MAYAR_WEBHOOK_SECRET ||
    "";

  if (secret && secret.length >= 16) {
    return secret;
  }

  // Fallback deterministik untuk local dev jika env belum disetel
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "omnifit-system";
  return `pos-umkm-plan-hmac-v1:${projectId}:local-fallback`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Format token: `v1.<base64url(json)>.<base64url(hmacSha256)>`
 */
export async function signPlanCookie(payload: SignedPlanPayload): Promise<string> {
  const enc = new TextEncoder();
  const payloadBytes = enc.encode(JSON.stringify(payload));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const signingInput = `v1.${payloadB64}`;

  const key = await importHmacKey(getPlanCookieSecret());
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(signingInput));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));

  return `${signingInput}.${sigB64}`;
}

export async function verifyPlanCookie(
  rawCookie?: string
): Promise<SignedPlanPayload | null> {
  if (!rawCookie) return null;

  let token = rawCookie.trim();
  if (token.includes("%")) {
    try {
      token = decodeURIComponent(token);
    } catch {
      return null;
    }
  }

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") {
    return null;
  }

  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const enc = new TextEncoder();
    const signingInput = `v1.${payloadB64}`;
    const key = await importHmacKey(getPlanCookieSecret());
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, enc.encode(signingInput))
    );
    const providedSig = base64UrlToBytes(sigB64);

    if (!timingSafeEqualBytes(expectedSig, providedSig)) {
      return null;
    }

    const decodedJson = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    const parsed = JSON.parse(decodedJson);
    if (!parsed || typeof parsed !== "object" || typeof parsed.userId !== "string") {
      return null;
    }
    return parsed as SignedPlanPayload;
  } catch {
    return null;
  }
}
