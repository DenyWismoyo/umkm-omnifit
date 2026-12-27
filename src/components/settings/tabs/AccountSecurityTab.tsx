"use client";

import React, { useState } from "react";
import {
  EmailAuthProvider,
  linkWithPopup,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { googleProvider } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { isSyntheticPhoneEmail, extractPhoneFromSyntheticEmail, translateFirebaseAuthError } from "@/lib/phoneAuthHelper";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShieldCheck,
  KeyRound,
  MailCheck,
  AlertTriangle,
  Link2,
  Clock,
  Lock,
  Loader2,
  UserCog,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

interface AccountSecurityTabProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
}

export function AccountSecurityTab({ formData, setFormData }: AccountSecurityTabProps) {
  const { user, isSuperAdmin, isEmailUnverified, resendVerificationEmail } = useAuth();

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Email verification & Google link state
  const [isSendingVerify, setIsSendingVerify] = useState(false);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);

  // Super Admin password reset state (Opsi B)
  const [adminTargetIdentifier, setAdminTargetIdentifier] = useState("");
  const [adminNewPassword, setAdminNewPassword] = useState("");
  const [isResettingUser, setIsResettingUser] = useState(false);

  const isPhoneSynthetic = isSyntheticPhoneEmail(user?.email);
  const displayPhone = extractPhoneFromSyntheticEmail(user?.email);
  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === "password")
  );
  const hasGoogleProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === "google.com")
  );

  const idleLockMinutes = Number(formData?.posConfig?.idleLockMinutes || 0);

  const handleResendVerification = async () => {
    try {
      setIsSendingVerify(true);
      await resendVerificationEmail();
      toast.success("Email verifikasi berhasil dikirim! Periksa kotak masuk atau folder spam.");
    } catch (err: any) {
      toast.error(translateFirebaseAuthError(err));
    } finally {
      setIsSendingVerify(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user || !user.email) {
      toast.error("Akun Anda tidak mendukung kata sandi langsung.");
      return;
    }
    if (!currentPassword) {
      toast.error("Masukkan kata sandi saat ini untuk verifikasi keamanan.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    try {
      setIsUpdatingPassword(true);
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Kata sandi berhasil diperbarui!");
    } catch (err: any) {
      toast.error(translateFirebaseAuthError(err));
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (!user) return;
    try {
      setIsLinkingGoogle(true);
      await linkWithPopup(user, googleProvider);
      toast.success("Akun Google berhasil ditautkan! Anda kini bisa masuk 1-klik dengan Google.");
    } catch (err: any) {
      if (err?.code === "auth/credential-already-in-use") {
        toast.error("Akun Google tersebut sudah terhubung ke akun toko lain.");
      } else if (err?.code !== "auth/popup-closed-by-user") {
        toast.error(translateFirebaseAuthError(err));
      }
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleSuperAdminResetPassword = async () => {
    if (!user) return;
    if (!adminTargetIdentifier.trim()) {
      toast.error("Masukkan Nomor HP, Email, Email Pemulihan, atau UID pengguna target.");
      return;
    }
    if (adminNewPassword.length < 8) {
      toast.error("Kata sandi sementara minimal 8 karakter.");
      return;
    }

    try {
      setIsResettingUser(true);
      const idToken = await user.getIdToken();
      const res = await fetch("/api/auth/admin-reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          identifier: adminTargetIdentifier.trim(),
          newPassword: adminNewPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal mereset kata sandi pengguna.");
      }
      toast.success(json.message || "Kata sandi pengguna berhasil direset!");
      setAdminTargetIdentifier("");
      setAdminNewPassword("");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mereset kata sandi pengguna.");
    } finally {
      setIsResettingUser(false);
    }
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. Status Verifikasi Email & Metode Login Tertaut */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Status Akun &amp; Metode Login Tertaut</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Tautkan akun Google dan atur email pemulihan agar akun toko tidak pernah terkunci.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          {/* Status Verifikasi Email */}
          {isEmailUnverified && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-amber-950">Email Akun Belum Diverifikasi</p>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Verifikasi alamat <strong>{user?.email}</strong> agar pemulihan kata sandi dan keamanan akun berjalan optimal.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isSendingVerify}
                onClick={handleResendVerification}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0"
              >
                {isSendingVerify ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <MailCheck className="h-3.5 w-3.5 mr-1.5" />
                )}
                Kirim Ulang Verifikasi
              </Button>
            </div>
          )}

          {/* Ringkasan Identitas & Link Google */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Identitas Utama Login
              </span>
              <p className="font-extrabold text-slate-900 text-sm">
                {isPhoneSynthetic
                  ? `No. HP: ${displayPhone}`
                  : user?.email || user?.phoneNumber || "-"}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {hasPasswordProvider && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[11px] font-bold">
                    <CheckCircle2 className="h-3 w-3" />
                    {isPhoneSynthetic ? "No. HP + Sandi" : "Email + Sandi"}
                  </span>
                )}
                {hasGoogleProvider && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 text-blue-800 px-2 py-0.5 text-[11px] font-bold">
                    <CheckCircle2 className="h-3 w-3" />
                    Google Tertaut
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between gap-2">
              <div>
                <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Tautkan Akun Google</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {hasGoogleProvider
                    ? "Akun Google sudah terhubung sebagai metode masuk 1-klik & cadangan."
                    : "Hubungkan Google ke akun toko ini agar terhindar dari duplikasi akun & mudah dipulihkan."}
                </p>
              </div>
              {!hasGoogleProvider && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isLinkingGoogle}
                  onClick={handleLinkGoogle}
                  className="w-full h-8.5 text-xs font-bold border-blue-200 text-blue-700 hover:bg-blue-50"
                >
                  {isLinkingGoogle ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  Tautkan Google Sekarang
                </Button>
              )}
            </div>
          </div>

          {/* Opsi B: Email Pemulihan untuk Akun No. HP */}
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2">
            <label className="font-extrabold text-emerald-950 block">
              Email Pemulihan Cadangan (Opsi Pemulihan Akun No. HP)
            </label>
            <p className="text-[11px] text-slate-600">
              Catat email aktif Anda di sini sebagai verifikasi kepemilikan toko apabila sewaktu-waktu lupa sandi akun No. HP dan SMS OTP sedang terkendala operator. Jangan lupa klik <strong>Simpan Pengaturan</strong> di bawah setelah mengisi.
            </p>
            <Input
              type="email"
              value={formData.recoveryEmail || ""}
              onChange={(e) =>
                setFormData((prev: any) => ({ ...prev, recoveryEmail: e.target.value }))
              }
              placeholder="contoh: pemilik.toko@gmail.com"
              className="h-9.5 bg-white border-emerald-200 text-xs max-w-md"
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. Ganti Kata Sandi (dengan Re-Authentication OWASP ASVS) */}
      {hasPasswordProvider && (
        <Card className="border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              <span>Ganti Kata Sandi Akun</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Memerlukan kata sandi lama untuk re-autentikasi. Kata sandi baru minimal 8 karakter.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs max-w-md">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Kata Sandi Saat Ini</label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi lama"
                className="h-9.5 text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Kata Sandi Baru (Min. 8 Karakter)
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="h-9.5 text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Konfirmasi Kata Sandi Baru
              </label>
              <Input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="h-9.5 text-xs"
              />
            </div>
            <Button
              type="button"
              disabled={isUpdatingPassword}
              onClick={handleChangePassword}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
            >
              {isUpdatingPassword ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>{isUpdatingPassword ? "Memperbarui..." : "Perbarui Kata Sandi"}</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 3. Auto-Lock Layar Kasir (Idle Session Timeout) */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            <span>Kunci Layar Otomatis (Idle Auto-Lock Kasir)</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Kunci layar kasir otomatis dengan PIN jika perangkat tidak disentuh beberapa menit. Keranjang belanja aktif tetap aman dan tidak hilang.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 text-xs space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              { value: 0, label: "Nonaktif" },
              { value: 5, label: "5 Menit" },
              { value: 15, label: "15 Menit" },
              { value: 30, label: "30 Menit" },
              { value: 60, label: "60 Menit" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setFormData((prev: any) => ({
                    ...prev,
                    posConfig: {
                      ...prev.posConfig,
                      idleLockMinutes: opt.value,
                    },
                  }))
                }
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  idleLockMinutes === opt.value
                    ? "bg-amber-500 text-slate-950 border-amber-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Aktif saat tombol <strong>Simpan Pengaturan</strong> ditekan. Untuk membuka kunci layar, staf memasukkan PIN Kasir atau PIN Pemilik.
          </p>
        </CardContent>
      </Card>

      {/* 4. Panel Bantuan Reset Sandi Pengguna (Khusus Super Admin — Opsi B) */}
      {isSuperAdmin && (
        <Card className="border-rose-200 bg-rose-50/30">
          <CardHeader className="pb-3 border-b border-rose-100">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2 text-rose-950">
              <UserCog className="h-4 w-4 text-rose-600" />
              <span>Super Admin — Reset Kata Sandi Pengguna</span>
            </CardTitle>
            <CardDescription className="text-xs text-rose-800/80">
              Gunakan fitur ini untuk membantu pemilik toko (khususnya akun No. HP) yang lupa sandi dan terkendala SMS OTP. Sesi lama pengguna otomatis dicabut.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs max-w-md">
            <div>
              <label className="font-bold text-slate-800 block mb-1">
                No. HP / Email / Email Pemulihan / UID Pengguna
              </label>
              <Input
                type="text"
                value={adminTargetIdentifier}
                onChange={(e) => setAdminTargetIdentifier(e.target.value)}
                placeholder="0812xxxxxxxx atau email@toko.com"
                className="h-9.5 bg-white text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-slate-800 block mb-1">
                Kata Sandi Sementara Baru (Min. 8 Karakter)
              </label>
              <Input
                type="text"
                value={adminNewPassword}
                onChange={(e) => setAdminNewPassword(e.target.value)}
                placeholder="Contoh: TokoAman2026!"
                className="h-9.5 bg-white font-mono text-xs"
              />
            </div>
            <Button
              type="button"
              disabled={isResettingUser}
              onClick={handleSuperAdminResetPassword}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs gap-1.5"
            >
              {isResettingUser ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              <span>{isResettingUser ? "Mereset Sandi..." : "Reset Kata Sandi Pengguna"}</span>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
