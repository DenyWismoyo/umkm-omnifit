import { describe, it, expect } from "vitest";
import { signPlanCookie, verifyPlanCookie, SignedPlanPayload } from "@/lib/planCookie";
import { hashPinScrypt, isHashedPin, verifyPinMatch } from "@/lib/pinCrypto";
import {
  extractPhoneFromSyntheticEmail,
  formatPhoneToE164,
  isSyntheticPhoneEmail,
  isValidIdPhone,
  phoneToSyntheticEmail,
} from "@/lib/phoneAuthHelper";

describe("HMAC Signed __plan Cookie Security (P0-5)", () => {
  const samplePayload: SignedPlanPayload = {
    userId: "owner-uid-123",
    role: "cashier",
    tier: "basic",
    industry: "fnb",
    isTrial: false,
    isActive: true,
    trialEndsAt: 0,
    storeCode: "TK-123456",
    updatedAt: 1700000000000,
  };

  it("signs and verifies a valid payload cleanly", async () => {
    const token = await signPlanCookie(samplePayload);
    expect(token.startsWith("v1.")).toBe(true);
    const verified = await verifyPlanCookie(token);
    expect(verified).toEqual(samplePayload);
  });

  it("rejects tampered payload trying to escalate cashier -> owner / enterprise", async () => {
    const token = await signPlanCookie(samplePayload);
    const [, , sig] = token.split(".");
    const forgedPayload = { ...samplePayload, role: "owner", tier: "enterprise" };
    const forgedB64 = Buffer.from(JSON.stringify(forgedPayload))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    const forgedToken = `v1.${forgedB64}.${sig}`;

    expect(await verifyPlanCookie(forgedToken)).toBeNull();
  });

  it("rejects legacy unsigned raw JSON cookie", async () => {
    const rawJson = JSON.stringify({ role: "owner", tier: "enterprise" });
    expect(await verifyPlanCookie(rawJson)).toBeNull();
  });
});

describe("Scrypt PIN Hashing & Verification (P1-4)", () => {
  it("hashes 4-6 digit PIN and verifies accurately", () => {
    const hashed = hashPinScrypt("482910");
    expect(isHashedPin(hashed)).toBe(true);
    expect(hashed).not.toContain("482910");
    expect(verifyPinMatch("482910", hashed)).toBe(true);
    expect(verifyPinMatch("482911", hashed)).toBe(false);
  });

  it("remains backwards-compatible with legacy plaintext PINs", () => {
    expect(isHashedPin("1234")).toBe(false);
    expect(verifyPinMatch("1234", "1234")).toBe(true);
    expect(verifyPinMatch("9999", "1234")).toBe(false);
  });
});

describe("Indonesian Phone Auth Normalization", () => {
  it("normalizes 08xx / 628xx / +628xx consistently", () => {
    expect(isValidIdPhone("081234567890")).toBe(true);
    expect(isValidIdPhone("+6281234567890")).toBe(true);
    expect(isValidIdPhone("12345")).toBe(false);
    expect(formatPhoneToE164("0812-3456-7890")).toBe("+6281234567890");

    const syn = phoneToSyntheticEmail("081234567890");
    expect(syn).toBe("6281234567890@phone.posumkm.id");
    expect(isSyntheticPhoneEmail(syn)).toBe(true);
    expect(extractPhoneFromSyntheticEmail(syn)).toBe("081234567890");
  });
});
