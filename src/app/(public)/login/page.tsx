"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ConfirmationResult } from "firebase/auth";
import { useAuth } from "@/context/AuthContext";
import { useBrand } from "@/context/BrandContext";
import { translateFirebaseAuthError } from "@/lib/phoneAuthHelper";
import { checkRouteAccess } from "@/lib/routePermissions";
import { LoginShowcasePanel } from "@/components/auth/LoginShowcasePanel";
import { PhonePasswordResetPanel } from "@/components/auth/PhonePasswordResetPanel";
import { CashierPinLoginTab } from "@/components/auth/CashierPinLoginTab";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Store,
  Loader2,
  UserCheck,
  ChevronRight,
  Smartphone,
  Mail,
  Eye,
  EyeOff,
  MessageSquareText,
} from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const {
    user,
    signInWithGoogle,
    registerWithPhonePassword,
    signInWithPhonePassword,
    registerWithEmailPassword,
    signInWithEmailPassword,
    sendResetPasswordEmail,
    sendPhoneOtp,
    confirmPhoneOtp,
    loginWithStoreCodeAndPin,
    loading,
    activeRole,
    shopProfile,
  } = useAuth();
  const brand = useBrand();
  const router = useRouter();
  const isWhiteLabelPortal = brand.mode === "custom_domain" || brand.mode === "dedicated";
  const lockedStoreCode = isWhiteLabelPortal ? brand.storeCode || "" : "";

  const [signingIn, setSigningIn] = useState(false);
  const [loginTab, setLoginTab] = useState<"owner" | "cashier">("owner");
  const [ownerAuthMode, setOwnerAuthMode] = useState<"login" | "register">("login");
  const [ownerAuthMethod, setOwnerAuthMethod] = useState<"phone" | "email">("phone");
  const [phoneAuthSubMode, setPhoneAuthSubMode] = useState<"password" | "otp">("password");
  const [ownerNameInput, setOwnerNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpCodeInput, setOtpCodeInput] = useState("");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [otpFallbackNotice, setOtpFallbackNotice] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [isPhoneResetOpen, setIsPhoneResetOpen] = useState(false);
  const [redirectTarget, setRedirectTarget] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "cashier") setLoginTab("cashier");

    const rawRedirect = params.get("redirect")?.trim() || "";
    if (
      rawRedirect.startsWith("/") &&
      !rawRedirect.startsWith("//") &&
      !rawRedirect.startsWith("/login") &&
      !rawRedirect.startsWith("/api/")
    ) {
      setRedirectTarget(rawRedirect);
    }
  }, []);

  useEffect(() => {
    if (isPhoneResetOpen) return;
    if (!loading && user) {
      if (activeRole === "cashier") {
        if (redirectTarget) {
          const check = checkRouteAccess({
            pathname: redirectTarget,
            role: "cashier",
            tier: "pro",
            industry: shopProfile?.industry || "universal",
            isTrial: true,
          });
          if (check.allowed) {
            router.replace(redirectTarget);
            return;
          }
        }
        router.replace("/pos");
      } else if (!shopProfile || !shopProfile.industry || !shopProfile.shopName) {
        router.replace("/onboarding");
      } else {
        router.replace(redirectTarget || "/dashboard");
      }
    }
  }, [user, loading, activeRole, router, shopProfile, redirectTarget, isPhoneResetOpen]);

  const handleGoogleLogin = async () => {
    try {
      setSigningIn(true);
      await signInWithGoogle();
      toast.success(`Selamat datang di ${brand.appName}!`);
    } catch (error: any) {
      if (error?.code !== "auth/popup-closed-by-user") {
        toast.error(translateFirebaseAuthError(error));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleOwnerCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmittingAuth(true);
      if (ownerAuthMethod === "phone") {
        if (phoneAuthSubMode === "otp") {
          setOtpFallbackNotice(null);
          if (!otpConfirmation) {
            setIsSendingOtp(true);
            try {
              const conf = await sendPhoneOtp(phoneInput, "login-recaptcha-container");
              setOtpConfirmation(conf);
              toast.success("Kode OTP 6 digit telah dikirim via SMS!");
            } catch (otpErr: any) {
              const code = String(otpErr?.code || "");
              if (
                code.includes("-39") ||
                code === "auth/quota-exceeded" ||
                code === "auth/billing-not-enabled" ||
                code === "auth/too-many-requests"
              ) {
                setOtpFallbackNotice(
                  "SMS OTP dibatasi sementara oleh filter anti-spam. Gunakan No. HP + Kata Sandi agar langsung masuk."
                );
              }
              throw otpErr;
            } finally {
              setIsSendingOtp(false);
            }
            return;
          }
          if (otpCodeInput.trim().length < 6) {
            toast.error("Masukkan 6 digit kode OTP dari SMS.");
            return;
          }
          await confirmPhoneOtp(otpConfirmation, otpCodeInput, ownerNameInput);
          toast.success(`Berhasil masuk ke ${brand.appName}!`);
          return;
        }

        if (!phoneInput.trim()) {
          toast.error("Masukkan nomor HP / WhatsApp Anda.");
          return;
        }
        if (ownerAuthMode === "register") {
          if (passwordInput.length < 8) {
            toast.error("Kata sandi pendaftaran minimal 8 karakter.");
            return;
          }
          if (passwordInput !== confirmPasswordInput) {
            toast.error("Konfirmasi kata sandi tidak cocok.");
            return;
          }
          if (!ownerNameInput.trim()) {
            toast.error("Masukkan nama pemilik usaha.");
            return;
          }
          await registerWithPhonePassword(phoneInput, passwordInput, ownerNameInput);
          toast.success("Pendaftaran dengan Nomor HP berhasil!");
        } else {
          if (passwordInput.length < 6) {
            toast.error("Kata sandi minimal 6 karakter.");
            return;
          }
          await signInWithPhonePassword(phoneInput, passwordInput);
          toast.success(`Selamat datang kembali di ${brand.appName}!`);
        }
      } else {
        if (!emailInput.trim()) {
          toast.error("Masukkan alamat email Anda.");
          return;
        }
        if (ownerAuthMode === "register") {
          if (passwordInput.length < 8) {
            toast.error("Kata sandi pendaftaran minimal 8 karakter.");
            return;
          }
          if (passwordInput !== confirmPasswordInput) {
            toast.error("Konfirmasi kata sandi tidak cocok.");
            return;
          }
          if (!ownerNameInput.trim()) {
            toast.error("Masukkan nama pemilik usaha.");
            return;
          }
          await registerWithEmailPassword(emailInput, passwordInput, ownerNameInput);
          toast.success("Pendaftaran berhasil! Cek kotak masuk email Anda untuk verifikasi.");
        } else {
          if (passwordInput.length < 6) {
            toast.error("Kata sandi minimal 6 karakter.");
            return;
          }
          await signInWithEmailPassword(emailInput, passwordInput);
          toast.success(`Selamat datang kembali di ${brand.appName}!`);
        }
      }
    } catch (err: any) {
      toast.error(translateFirebaseAuthError(err));
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!emailInput.trim()) {
      toast.info("Ketik alamat email Anda terlebih dahulu lalu klik Lupa Sandi.");
      return;
    }
    try {
      await sendResetPasswordEmail(emailInput);
      toast.success("Tautan reset kata sandi telah dikirim ke email Anda.");
    } catch (err: any) {
      toast.error(translateFirebaseAuthError(err));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
          <p className="text-xs font-semibold text-slate-400">Memeriksa sesi...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white font-sans">
      <LoginShowcasePanel brand={brand} isWhiteLabelPortal={isWhiteLabelPortal} />

      <div className="flex w-full lg:w-[460px] xl:w-[500px] flex-col justify-center bg-slate-950 p-6 sm:p-8 lg:p-10 text-slate-100 shadow-2xl relative">
        <div className="w-full max-w-sm mx-auto space-y-5">
          <div className="text-left space-y-1">
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Masuk ke {isWhiteLabelPortal ? brand.appName : "POS UMKM"}
            </h3>
            <p className="text-xs text-slate-400">
              Pilih peran untuk mengelola toko atau membuka kasir.
            </p>
          </div>

          <Tabs
            value={loginTab}
            onValueChange={(v) => setLoginTab(v as "owner" | "cashier")}
            className="w-full"
          >
            <TabsList className="grid grid-cols-2 w-full h-11 rounded-xl bg-slate-900 border border-slate-800 p-1">
              <TabsTrigger
                value="owner"
                className="flex items-center justify-center gap-1.5 text-xs font-bold rounded-lg data-[state=active]:bg-emerald-500 data-[state=active]:text-slate-950 text-slate-300 transition-all cursor-pointer"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Pemilik Toko</span>
              </TabsTrigger>
              <TabsTrigger
                value="cashier"
                className="flex items-center justify-center gap-1.5 text-xs font-bold rounded-lg data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 text-slate-300 transition-all cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Login Kasir</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="owner" className="space-y-3.5 pt-2 text-left">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerAuthMode("login");
                      setOtpConfirmation(null);
                    }}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                      ownerAuthMode === "login"
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerAuthMode("register");
                      setOtpConfirmation(null);
                      setIsPhoneResetOpen(false);
                    }}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                      ownerAuthMode === "register"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Daftar Baru
                  </button>
                </div>

                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerAuthMethod("phone");
                      setOtpConfirmation(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      ownerAuthMethod === "phone"
                        ? "bg-emerald-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Smartphone className="h-3 w-3" />
                    <span>No. HP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerAuthMethod("email");
                      setOtpConfirmation(null);
                      setIsPhoneResetOpen(false);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      ownerAuthMethod === "email"
                        ? "bg-emerald-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Mail className="h-3 w-3" />
                    <span>Email</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleOwnerCredentialSubmit} className="space-y-2.5 text-xs">
                {ownerAuthMode === "register" && (
                  <div>
                    <label className="font-bold text-slate-300 block mb-1 text-[11px]">
                      Nama Pemilik Usaha
                    </label>
                    <Input
                      type="text"
                      value={ownerNameInput}
                      onChange={(e) => setOwnerNameInput(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="h-9.5 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                    />
                  </div>
                )}

                {ownerAuthMethod === "phone" ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-300 text-[11px]">
                          Nomor HP / WhatsApp
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setPhoneAuthSubMode((m) => (m === "password" ? "otp" : "password"));
                            setOtpConfirmation(null);
                            setOtpCodeInput("");
                          }}
                          className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <MessageSquareText className="h-3 w-3" />
                          <span>
                            {phoneAuthSubMode === "password" ? "Pakai SMS OTP" : "Pakai Sandi"}
                          </span>
                        </button>
                      </div>
                      <Input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        disabled={Boolean(otpConfirmation)}
                        className="h-9.5 font-mono bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                      />
                    </div>

                    {phoneAuthSubMode === "password" ? (
                      <>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-bold text-slate-300 text-[11px]">
                              Kata Sandi ({ownerAuthMode === "register" ? "Min. 8" : "Min. 6"})
                            </label>
                            {ownerAuthMode === "login" && (
                              <button
                                type="button"
                                onClick={() => setIsPhoneResetOpen((v) => !v)}
                                className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                              >
                                Lupa sandi?
                              </button>
                            )}
                          </div>
                          <div className="relative">
                            <Input
                              type={showPassword ? "text" : "password"}
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder="••••••••"
                              className="h-9.5 pr-9 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        {ownerAuthMode === "register" && (
                          <div>
                            <label className="font-bold text-slate-300 block mb-1 text-[11px]">
                              Konfirmasi Kata Sandi
                            </label>
                            <Input
                              type={showPassword ? "text" : "password"}
                              value={confirmPasswordInput}
                              onChange={(e) => setConfirmPasswordInput(e.target.value)}
                              placeholder="Ketik ulang kata sandi"
                              className="h-9.5 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                            />
                          </div>
                        )}
                      </>
                    ) : otpConfirmation ? (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="font-bold text-emerald-300 text-[11px]">
                            Kode OTP 6 Digit
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setOtpConfirmation(null);
                              setOtpCodeInput("");
                            }}
                            className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                          >
                            Ganti Nomor
                          </button>
                        </div>
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCodeInput}
                          onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, ""))}
                          placeholder="• • • • • •"
                          className="h-10 text-center text-base font-mono font-black tracking-[0.35em] bg-slate-900 border-emerald-500/60 text-emerald-300 rounded-xl"
                        />
                      </div>
                    ) : (
                      otpFallbackNotice && (
                        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-2 text-[11px] text-amber-200">
                          <p className="leading-snug">{otpFallbackNotice}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setPhoneAuthSubMode("password");
                              setOtpFallbackNotice(null);
                              setOtpConfirmation(null);
                            }}
                            className="w-full h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                          >
                            Beralih ke No. HP + Sandi
                          </button>
                        </div>
                      )
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <label className="font-bold text-slate-300 block mb-1 text-[11px]">
                        Alamat Email
                      </label>
                      <Input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="nama@usaha.com"
                        className="h-9.5 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-300 text-[11px]">Kata Sandi</label>
                        {ownerAuthMode === "login" && (
                          <button
                            type="button"
                            onClick={handleForgotPassword}
                            className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                          >
                            Lupa sandi?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder={ownerAuthMode === "register" ? "Min. 8 karakter" : "Min. 6 karakter"}
                          className="h-9.5 pr-9 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {ownerAuthMode === "register" && (
                      <div>
                        <label className="font-bold text-slate-300 block mb-1 text-[11px]">
                          Konfirmasi Kata Sandi
                        </label>
                        <Input
                          type={showPassword ? "text" : "password"}
                          value={confirmPasswordInput}
                          onChange={(e) => setConfirmPasswordInput(e.target.value)}
                          placeholder="Ketik ulang kata sandi"
                          className="h-9.5 bg-slate-900 border-slate-700 text-white text-xs rounded-xl focus:border-emerald-400"
                        />
                      </div>
                    )}
                  </>
                )}

                <div id="login-recaptcha-container" />

                <button
                  type="submit"
                  disabled={isSubmittingAuth || isSendingOtp}
                  className="w-full h-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                >
                  {(isSubmittingAuth || isSendingOtp) && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {ownerAuthMethod === "phone" && phoneAuthSubMode === "otp"
                      ? otpConfirmation
                        ? "Verifikasi OTP"
                        : "Kirim SMS OTP"
                      : ownerAuthMode === "register"
                      ? `Daftar (${ownerAuthMethod === "phone" ? "No. HP" : "Email"})`
                      : `Masuk (${ownerAuthMethod === "phone" ? "No. HP" : "Email"})`}
                  </span>
                </button>
              </form>

              {isPhoneResetOpen && ownerAuthMethod === "phone" && (
                <PhonePasswordResetPanel
                  initialPhone={phoneInput}
                  sendPhoneOtp={sendPhoneOtp}
                  onClose={() => setIsPhoneResetOpen(false)}
                  onSuccess={(usedPhone) => {
                    setPhoneInput(usedPhone);
                    setPasswordInput("");
                    setIsPhoneResetOpen(false);
                  }}
                />
              )}

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-slate-800" />
                <span className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  atau
                </span>
                <div className="flex-1 border-t border-slate-800" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 hover:border-slate-500 shadow-sm flex items-center justify-center gap-2.5 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer"
              >
                {signingIn ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
                  </svg>
                )}
                <span>{signingIn ? "Menghubungkan..." : "Lanjutkan dengan Google"}</span>
              </button>

              {!isWhiteLabelPortal && (
                <div className="text-center pt-1">
                  <Link
                    href="/onboarding?mode=trial"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 hover:text-emerald-300 hover:underline"
                  >
                    <span>Trial 30 Hari PRO Gratis • Setup Usaha</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </TabsContent>

            <TabsContent value="cashier">
              <CashierPinLoginTab
                lockedStoreCode={lockedStoreCode}
                loginWithStoreCodeAndPin={loginWithStoreCodeAndPin}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
