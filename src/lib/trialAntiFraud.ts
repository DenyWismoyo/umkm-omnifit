import crypto from "crypto";

const HASH_SALT = process.env.TRIAL_HASH_SALT || "omnifit-pos-umkm-trial-ledger-v1";

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "guerrillamail.info",
  "sharklasers.com",
  "mailinator.com",
  "10minutemail.com",
  "10minutemail.net",
  "yopmail.com",
  "yopmail.fr",
  "dispostable.com",
  "trashmail.com",
  "maildrop.cc",
  "getnada.com",
  "mohmal.com",
  "fakeinbox.com",
  "throwawaymail.com",
]);

export function hashLedgerKey(namespace: string, rawValue: string): string {
  return crypto
    .createHash("sha256")
    .update(`${HASH_SALT}:${namespace}:${rawValue.trim().toLowerCase()}`)
    .digest("hex");
}

export function canonicalizeEmail(email: string): {
  canonical: string;
  domain: string;
  isDisposable: boolean;
} {
  const cleaned = String(email || "").trim().toLowerCase();
  const atIdx = cleaned.indexOf("@");
  if (atIdx <= 0) {
    return { canonical: cleaned, domain: "", isDisposable: false };
  }

  let local = cleaned.slice(0, atIdx);
  let domain = cleaned.slice(atIdx + 1);

  if (domain === "googlemail.com") {
    domain = "gmail.com";
  }

  // Strip +alias (umum pada Gmail, Outlook, Yahoo, Fastmail)
  const plusIdx = local.indexOf("+");
  if (plusIdx > 0) {
    local = local.slice(0, plusIdx);
  }

  // Gmail mengabaikan semua titik di local-part
  if (domain === "gmail.com") {
    local = local.replace(/\./g, "");
  }

  return {
    canonical: `${local}@${domain}`,
    domain,
    isDisposable: DISPOSABLE_EMAIL_DOMAINS.has(domain),
  };
}

export function maskEmailForHint(email?: string): string {
  if (!email || !email.includes("@")) return "";
  const [local, domain] = email.split("@");
  if (local.length <= 2) {
    return `${local[0] || "*"}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

/**
 * Normalisasi nomor WhatsApp Indonesia (0812... / +62812... -> 62812...)
 * Mengembalikan string kosong jika tidak valid (< 10 atau > 15 digit).
 */
export function normalizeIndonesiaPhone(phone?: string): string {
  if (!phone) return "";
  let digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) return "";
  // Tolak nomor dummy berulang seperti 628000000000 atau 628111111111
  const localBody = digits.slice(2);
  if (/^(\d)\1{7,}$/.test(localBody)) return "";
  return digits;
}

export function extractClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for") || "";
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "";
}

export function readCookieValue(request: Request, name: string): string {
  const header = request.headers.get("cookie") || "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = header.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

export function getTodayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}
