"use client";

import React, { useState } from "react";
import { signOut as firebaseSignOut, type ConfirmationResult } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { translateFirebaseAuthError } from "@/lib/phoneAuthHelper";
import { Input } from "@/components/ui/input";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface PhonePasswordResetPanelProps {
  initialPhone: string;
  sendPhoneOtp: (phone: string, recaptchaContainerId: string) => Promise<ConfirmationResult>;
  onClose: () => void;
  onSuccess: (phoneUsed: string) => void;
}

export function PhonePasswordResetPanel({
  initialPhone,
  sendPhoneOtp,
  onClose,
  onSuccess,
}: PhonePasswordResetPanelProps) {
  const [method, setMethod] = useState<"otp" | "recovery">("otp");
  const [resetPhoneInput, setResetPhoneInput] = useState(initialPhone);
  const [resetOtpConf, setResetOtpConf] = useState<ConfirmationResult | null>(null);
  const [resetOtpCode, setResetOtpCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetOtpConf) {
      if (!resetPhoneInput.trim()) {
        toast.error("Masukkan nomor HP terdaftar Anda.");
        return;
      }
      try {
        setIsProcessing(true);
        const conf = await sendPhoneOtp(resetPhoneInput, "phone-reset-recaptcha");
        setResetOtpConf(conf);
        toast.success("Kode OTP 6 digit telah dikirim via SMS!");
      } catch (err: any) {
        toast.error(translateFirebaseAuthError(err));
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    if (resetOtpCode.trim().length < 6) {
      toast.error("Masukkan 6 digit kode OTP dari SMS.");
      return;
    }
    if (resetNewPassword.length < 8) {
      toast.error("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      toast.error("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    try {
      setIsProcessing(true);
      const cred = await resetOtpConf.confirm(resetOtpCode.trim());
      const otpIdToken = await cred.user.getIdToken(true);

      const res = await fetch("/api/auth/reset-phone-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${otpIdToken}`,
        },
        body: JSON.stringify({ newPassword: resetNewPassword }),
      });

      const json = await res.json().catch(() => ({}));
      await firebaseSignOut(auth).catch(() => {});

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memperbarui kata sandi.");
      }

      toast.success(json.message || "Kata sandi berhasil diperbarui! Silakan masuk.");
      onSuccess(resetPhoneInput);
    } catch (err: any) {
      toast.error(translateFirebaseAuthError(err));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/95 p-3.5 space-y-3 text-xs animate-in fade-in duration-150">
      <div className="flex items-center justify-between gap-2">
        <span className="font-extrabold text-emerald-300 flex items-center gap-1.5 text-[11px]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Reset Kata Sandi No. HP</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
        >
          Tutup
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950 p-0.5 border border-slate-800 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => setMethod("otp")}
          className={`py-1.5 rounded-md transition-colors cursor-pointer ${
            method === "otp" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Via SMS OTP
        </button>
        <button
          type="button"
          onClick={() => setMethod("recovery")}
          className={`py-1.5 rounded-md transition-colors cursor-pointer ${
            method === "recovery"
              ? "bg-emerald-600 text-white"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Email / Admin
        </button>
      </div>

      {method === "otp" ? (
        <form onSubmit={handleSubmit} className="space-y-2">
          <div>
            <label className="text-[11px] font-bold text-slate-300 block mb-1">
              Nomor HP Terdaftar
            </label>
            <Input
              type="tel"
              value={resetPhoneInput}
              onChange={(e) => setResetPhoneInput(e.target.value)}
              disabled={Boolean(resetOtpConf)}
              placeholder="0812xxxxxxxx"
              className="h-9 font-mono bg-slate-950 border-slate-700 text-white text-xs rounded-xl"
            />
          </div>

          {resetOtpConf && (
            <>
              <div>
                <label className="text-[11px] font-bold text-emerald-300 block mb-1">
                  Kode OTP 6 Digit (SMS)
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={resetOtpCode}
                  onChange={(e) => setResetOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="• • • • • •"
                  className="h-9 text-center font-mono font-black tracking-[0.3em] bg-slate-950 border-emerald-500/60 text-emerald-300 rounded-xl"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  Kata Sandi Baru (Min. 8 Karakter)
                </label>
                <Input
                  type="password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="h-9 bg-slate-950 border-slate-700 text-white text-xs rounded-xl"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <Input
                  type="password"
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="h-9 bg-slate-950 border-slate-700 text-white text-xs rounded-xl"
                />
              </div>
            </>
          )}

          <div id="phone-reset-recaptcha" />

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isProcessing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{resetOtpConf ? "Simpan Kata Sandi Baru" : "Kirim OTP Reset via SMS"}</span>
          </button>
        </form>
      ) : (
        <div className="space-y-2.5 text-[11px] text-slate-300 leading-relaxed">
          <ul className="list-disc pl-4 space-y-1 text-slate-400">
            <li>
              <strong className="text-slate-200">Google / Email Terkait:</strong> Masuk via{" "}
              <em>Google</em> atau gunakan <strong>Email → Lupa sandi?</strong>.
            </li>
            <li>
              <strong className="text-slate-200">Bantuan Super Admin:</strong> Kirim{" "}
              <strong>No. HP</strong> + <strong>Email Pemulihan</strong> yang tercatat di Pengaturan.
            </li>
          </ul>
          <button
            type="button"
            onClick={() => {
              const info = `Permintaan Reset Sandi POS UMKM\nNo. HP Akun: ${resetPhoneInput || initialPhone || "-"}\nDomain: ${typeof window !== "undefined" ? window.location.host : "-"}`;
              navigator.clipboard.writeText(info);
              toast.success("Format permintaan reset disalin! Kirim ke Super Admin.");
            }}
            className="w-full h-8.5 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-emerald-300 font-bold text-[11px] cursor-pointer"
          >
            Salin Format Permintaan Reset
          </button>
        </div>
      )}
    </div>
  );
}
