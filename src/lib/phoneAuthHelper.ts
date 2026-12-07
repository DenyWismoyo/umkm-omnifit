/**
 * Utilitas autentikasi multi-metode untuk POS UMKM Pro:
 * - Normalisasi nomor HP/WhatsApp Indonesia (08xx / 628xx / +628xx)
 * - Konversi ke format E.164 (+628xxx) untuk Firebase Phone OTP
 * - Konversi ke identifier internal (628xxx@phone.posumkm.id) untuk daftar/masuk
 *   pakai Nomor HP + Kata Sandi (100% gratis, tanpa kuota SMS & tanpa reCAPTCHA)
 * - Penerjemah pesan error Firebase Auth ke Bahasa Indonesia yang ramah pengguna.
 */

export const SYNTHETIC_PHONE_EMAIL_DOMAIN = "phone.posumkm.id";

export function normalizeIdPhoneDigits(raw: string): string {
  let digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }
  return digits;
}

export function isValidIdPhone(raw: string): boolean {
  const digits = normalizeIdPhoneDigits(raw);
  // Nomor HP Indonesia valid: 628xxxxxxxx (total 10–15 digit)
  return /^628\d{7,12}$/.test(digits);
}

export function formatPhoneToE164(raw: string): string {
  const digits = normalizeIdPhoneDigits(raw);
  if (!digits) return "";
  return `+${digits}`;
}

export function formatPhoneDisplayLocal(raw: string): string {
  const digits = normalizeIdPhoneDigits(raw);
  if (!digits) return "";
  if (digits.startsWith("62")) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function phoneToSyntheticEmail(rawPhone: string): string {
  const digits = normalizeIdPhoneDigits(rawPhone);
  return `${digits}@${SYNTHETIC_PHONE_EMAIL_DOMAIN}`;
}

export function isSyntheticPhoneEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${SYNTHETIC_PHONE_EMAIL_DOMAIN}`);
}

export function extractPhoneFromSyntheticEmail(email?: string | null): string {
  if (!isSyntheticPhoneEmail(email)) return "";
  const local = String(email).trim().toLowerCase().split("@")[0] || "";
  if (/^62\d{8,13}$/.test(local)) {
    return `0${local.slice(2)}`;
  }
  return local;
}

export function translateFirebaseAuthError(error: any): string {
  const code = String(error?.code || "");
  switch (code) {
    case "auth/email-already-in-use":
      return "Nomor HP atau email ini sudah terdaftar. Silakan pindah ke tab Masuk.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Nomor HP / email atau kata sandi salah. Periksa kembali data Anda.";
    case "auth/weak-password":
      return "Kata sandi terlalu lemah. Gunakan minimal 6 karakter.";
    case "auth/invalid-email":
      return "Format alamat email tidak valid.";
    case "auth/invalid-phone-number":
      return "Format nomor HP tidak valid. Contoh yang benar: 081234567890.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
    case "auth/operation-not-allowed":
      return "Metode login ini belum diaktifkan di Firebase Console. Silakan gunakan metode alternatif.";
    case "auth/billing-not-enabled":
    case "auth/quota-exceeded":
      return "Kuota SMS OTP sedang penuh. Gunakan metode Nomor HP + Kata Sandi (Gratis & Instan).";
    case "auth/error-code:-39":
    case "auth/captcha-check-failed":
    case "auth/missing-client-identifier":
      return "SMS OTP sedang dibatasi otomatis oleh filter anti-spam Google/operator (Error 39). Silakan gunakan metode Nomor HP + Kata Sandi yang gratis & langsung aktif.";
    case "auth/invalid-verification-code":
      return "Kode OTP 6 digit salah. Periksa kembali SMS Anda.";
    case "auth/code-expired":
      return "Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode baru.";
    case "auth/popup-closed-by-user":
      return "Login dibatalkan.";
    case "auth/unauthorized-domain":
      return "Domain ini belum terdaftar di Firebase Authorized Domains. Gunakan login Nomor HP/Email + Kata Sandi atau PIN Kasir.";
    default:
      return error?.message || "Terjadi kendala saat autentikasi. Silakan coba lagi.";
  }
}
