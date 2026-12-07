"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useOverlayBackGuard } from "@/hooks/useOverlayBackGuard";
import { BusinessSelector } from "@/components/shared/business/BusinessSelector";
import { StepIdentity } from "@/components/onboarding/StepIdentity";
import { StepCashiers } from "@/components/onboarding/StepCashiers";
import { StepOperations } from "@/components/onboarding/StepOperations";
import { OnboardingSuccessCard } from "@/components/onboarding/OnboardingSuccessCard";
import { IndustryPack, OnboardingCashierDraft, TrialBlockReason } from "@/types";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import {
  INDUSTRY_ONBOARDING_PRESETS,
  generateDefaultPin,
} from "@/data/onboardingPresets";
import { OnboardingApplyResult } from "@/services/firestore";
import { translateFirebaseAuthError } from "@/lib/phoneAuthHelper";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import {
  Store,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Crown,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  LogIn,
  Smartphone,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppModal } from "@/components/shared/modal/AppModal";

const VALID_INDUSTRIES: IndustryPack[] = [
  "fnb",
  "retail",
  "salon",
  "laundry",
  "universal",
  "coffeeshop",
];

const DRAFT_STORAGE_KEY = "pos_onboarding_trial_draft_v1";

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: Array<{ id: WizardStep; short: string; label: string }> = [
  { id: 1, short: "Usaha", label: "1. Identitas Usaha" },
  { id: 2, short: "Industri", label: "2. Jenis Usaha" },
  { id: 3, short: "Kasir", label: "3. Jumlah Kasir" },
  { id: 4, short: "Operasional", label: "4. Struk & Data" },
];

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEditMode = searchParams.get("edit") === "true";
  const isTrialEntry = searchParams.get("mode") === "trial";
  const queryIndustryRaw = searchParams.get("industry") as IndustryPack | null;
  const queryIndustry =
    queryIndustryRaw && VALID_INDUSTRIES.includes(queryIndustryRaw)
      ? queryIndustryRaw
      : null;

  const {
    user,
    shopProfile,
    cashiers: existingCashiers,
    activeRole,
    loading,
    signInWithGoogle,
    registerWithPhonePassword,
    registerWithEmailPassword,
    signOut,
    completeOnboarding,
  } = useAuth();

  // Step 1: Identitas Usaha
  const [ownerName, setOwnerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [shopName, setShopName] = useState("");
  const [address, setAddress] = useState("");
  const [tagline, setTagline] = useState("");

  // Step 2: Jenis Industri
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryPack | null>(
    queryIndustry
  );

  // Step 3: Jumlah Kasir & PIN
  const [cashierCount, setCashierCount] = useState<number>(1);
  const [cashierDrafts, setCashierDrafts] = useState<OnboardingCashierDraft[]>([
    { name: "Kasir 1", pin: generateDefaultPin(0), role: "cashier" },
  ]);
  const [ownerPin, setOwnerPin] = useState("");

  // Step 4: Operasional, Struk & Starter Data
  const [paperSize, setPaperSize] = useState<"58mm" | "80mm">("58mm");
  const [taxPercentage, setTaxPercentage] = useState<number>(0);
  const [receiptFooter, setReceiptFooter] = useState("");
  const [tableCount, setTableCount] = useState<number>(6);
  const [includeIndustryCategories, setIncludeIndustryCategories] = useState(true);
  const [includeSampleProducts, setIncludeSampleProducts] = useState(true);
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");

  // Flow State
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isAgreed, setIsAgreed] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [onboardingAuthMethod, setOnboardingAuthMethod] = useState<"phone" | "email" | "google">("phone");
  const [onboardingEmail, setOnboardingEmail] = useState("");
  const [onboardingPassword, setOnboardingPassword] = useState("");
  const [completedSummary, setCompletedSummary] = useState<{
    storeCode: string;
    setupResult: OnboardingApplyResult;
    trialBlocked?: boolean;
    trialBlockReason?: TrialBlockReason;
    trialBlockedHintEmail?: string;
  } | null>(null);

  const hydratedFromProfileRef = useRef(false);
  const hydratedDraftRef = useRef(false);

  // Back / Swipe-Back otomatis mundur 1 step (bukan keluar halaman)
  useOverlayBackGuard(currentStep > 1 && !completedSummary, () => {
    setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as WizardStep) : 1));
  });

  // Restore draft dari sessionStorage (berguna saat belum login & refresh halaman)
  useEffect(() => {
    if (hydratedDraftRef.current) return;
    hydratedDraftRef.current = true;
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft.ownerName) setOwnerName(draft.ownerName);
      if (draft.phoneNumber) setPhoneNumber(draft.phoneNumber);
      if (draft.shopName) setShopName(draft.shopName);
      if (draft.address) setAddress(draft.address);
      if (draft.tagline) setTagline(draft.tagline);
      if (!queryIndustry && draft.selectedIndustry && VALID_INDUSTRIES.includes(draft.selectedIndustry)) {
        setSelectedIndustry(draft.selectedIndustry);
      }
      if (Array.isArray(draft.cashierDrafts) && draft.cashierDrafts.length > 0) {
        setCashierDrafts(draft.cashierDrafts);
        setCashierCount(draft.cashierDrafts.length);
      }
      if (draft.ownerPin) setOwnerPin(draft.ownerPin);
      if (draft.paperSize === "58mm" || draft.paperSize === "80mm") setPaperSize(draft.paperSize);
      if (typeof draft.taxPercentage === "number") setTaxPercentage(draft.taxPercentage);
      if (draft.receiptFooter) setReceiptFooter(draft.receiptFooter);
      if (typeof draft.tableCount === "number") setTableCount(draft.tableCount);
      if (typeof draft.includeIndustryCategories === "boolean") {
        setIncludeIndustryCategories(draft.includeIndustryCategories);
      }
      if (typeof draft.includeSampleProducts === "boolean") {
        setIncludeSampleProducts(draft.includeSampleProducts);
      }
      if (draft.bankName) setBankName(draft.bankName);
      if (draft.bankAccountNumber) setBankAccountNumber(draft.bankAccountNumber);
      if (draft.bankAccountName) setBankAccountName(draft.bankAccountName);
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }, [queryIndustry]);

  // Pre-fill dari shopProfile & existingCashiers saat user sudah login
  useEffect(() => {
    if (loading || !user || hydratedFromProfileRef.current) return;
    if (!shopProfile && !user.displayName) return;

    hydratedFromProfileRef.current = true;
    setOwnerName((prev) => prev || shopProfile?.ownerName || user.displayName || "");
    setPhoneNumber((prev) => prev || shopProfile?.phoneNumber || "");
    setShopName((prev) => {
      if (prev) return prev;
      // Jangan timpa dengan placeholder generik "Toko Saya" bila belum selesai onboarding
      if (shopProfile?.onboardingCompleted && shopProfile.shopName) return shopProfile.shopName;
      if (shopProfile?.shopName && shopProfile.shopName !== "Toko Saya") return shopProfile.shopName;
      return "";
    });
    setAddress((prev) =>
      prev || (shopProfile?.address && shopProfile.address !== "Indonesia" ? shopProfile.address : "")
    );
    setTagline((prev) => prev || shopProfile?.tagline || "");
    if (!queryIndustry && shopProfile?.industry) {
      setSelectedIndustry((prev) => prev || shopProfile.industry || null);
    }
    if (shopProfile?.paperSize) setPaperSize(shopProfile.paperSize);
    if (typeof shopProfile?.taxPercentage === "number") setTaxPercentage(shopProfile.taxPercentage);
    if (shopProfile?.receiptFooter) setReceiptFooter((prev) => prev || shopProfile.receiptFooter || "");
    if (typeof shopProfile?.tableCount === "number") setTableCount(shopProfile.tableCount);
    if (shopProfile?.ownerPin) setOwnerPin((prev) => prev || shopProfile.ownerPin || "");
    if (shopProfile?.bankName) setBankName((prev) => prev || shopProfile.bankName || "");
    if (shopProfile?.bankAccountNumber) {
      setBankAccountNumber((prev) => prev || shopProfile.bankAccountNumber || "");
    }
    if (shopProfile?.bankAccountName) {
      setBankAccountName((prev) => prev || shopProfile.bankAccountName || "");
    }

    // Sinkronkan daftar kasir eksisting jika bukan sekadar default_cashier kosong
    if (existingCashiers && existingCashiers.length > 0) {
      const onlyUntouchedDefault =
        existingCashiers.length === 1 &&
        existingCashiers[0].id === "default_cashier" &&
        !shopProfile?.onboardingCompleted;

      if (!onlyUntouchedDefault) {
        const mapped: OnboardingCashierDraft[] = existingCashiers.map((c) => ({
          id: c.id,
          name: c.name,
          pin: c.pin,
          role: c.role || "cashier",
          isExisting: true,
        }));
        setCashierDrafts(mapped);
        setCashierCount(mapped.length);
      }
    }

    // Jika sedang edit toko yang sudah aktif, matikan sample products secara default agar lebih relevan
    if (isEditMode && shopProfile?.onboardingCompleted) {
      setIncludeSampleProducts(false);
    }
  }, [loading, user, shopProfile, existingCashiers, queryIndustry, isEditMode]);

  // Kasir tidak diizinkan mengakses halaman onboarding setup milik owner
  useEffect(() => {
    if (!loading && user && activeRole === "cashier") {
      router.replace("/pos");
    }
  }, [loading, user, activeRole, router]);

  // Redirect ke /dashboard hanya jika user sudah selesai onboarding dan tidak sedang edit / klik trial
  useEffect(() => {
    if (
      !loading &&
      user &&
      shopProfile?.industry &&
      shopProfile?.shopName &&
      shopProfile?.onboardingCompleted &&
      !isEditMode &&
      !isTrialEntry &&
      !completedSummary
    ) {
      router.replace("/dashboard");
    }
  }, [user, shopProfile, loading, isEditMode, isTrialEntry, completedSummary, router]);

  // Simpan draft otomatis ke sessionStorage saat user mengisi form
  useEffect(() => {
    if (completedSummary) return;
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          ownerName,
          phoneNumber,
          shopName,
          address,
          tagline,
          selectedIndustry,
          cashierDrafts,
          ownerPin,
          paperSize,
          taxPercentage,
          receiptFooter,
          tableCount,
          includeIndustryCategories,
          includeSampleProducts,
          bankName,
          bankAccountNumber,
          bankAccountName,
        })
      );
    } catch {
      // ignore
    }
  }, [
    ownerName,
    phoneNumber,
    shopName,
    address,
    tagline,
    selectedIndustry,
    cashierDrafts,
    ownerPin,
    paperSize,
    taxPercentage,
    receiptFooter,
    tableCount,
    includeIndustryCategories,
    includeSampleProducts,
    bankName,
    bankAccountNumber,
    bankAccountName,
    completedSummary,
  ]);

  const handleSelectIndustry = (industry: IndustryPack) => {
    setSelectedIndustry(industry);
    const preset = INDUSTRY_ONBOARDING_PRESETS[industry];
    if (preset) {
      if (!receiptFooter || receiptFooter === "Terima kasih atas kunjungan Anda!") {
        setReceiptFooter(preset.defaultReceiptFooter);
      }
      if (preset.supportsTables && tableCount === 0) {
        setTableCount(preset.defaultTableCount);
      }
    }
  };

  const handleChangeCashierCount = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(10, nextCount));
    const existingLocked = cashierDrafts.filter((c) => c.isExisting);
    const safeCount = Math.max(clamped, existingLocked.length || 1);
    setCashierCount(safeCount);

    setCashierDrafts((prev) => {
      if (safeCount > prev.length) {
        const added: OnboardingCashierDraft[] = [];
        for (let i = prev.length; i < safeCount; i++) {
          // Pastikan PIN default belum dipakai kasir lain
          let candidatePin = generateDefaultPin(i);
          const usedPins = new Set([...prev, ...added].map((x) => x.pin));
          while (usedPins.has(candidatePin)) {
            candidatePin = String(Math.floor(1000 + Math.random() * 9000));
          }
          added.push({
            name: `Kasir ${i + 1}`,
            pin: candidatePin,
            role: "cashier",
          });
        }
        return [...prev, ...added];
      }
      return prev.slice(0, safeCount);
    });
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      toast.error("Nama Toko / Usaha wajib diisi!");
      return;
    }
    if (!ownerName.trim()) {
      toast.error("Nama Pemilik Usaha wajib diisi!");
      return;
    }
    if (!phoneNumber.trim()) {
      toast.error("Nomor WhatsApp / HP Aktif wajib diisi!");
      return;
    }
    setCurrentStep(2);
  };

  const handleStep2Next = () => {
    if (!selectedIndustry) {
      toast.error("Pilih salah satu jenis usaha terlebih dahulu!");
      return;
    }
    setCurrentStep(3);
  };

  const handleStep3Next = () => {
    if (cashierDrafts.length === 0) {
      toast.error("Minimal harus ada 1 akun kasir.");
      return;
    }

    const seenPins = new Set<string>();
    for (let i = 0; i < cashierDrafts.length; i++) {
      const c = cashierDrafts[i];
      if (!c.name.trim()) {
        toast.error(`Nama staf kasir #${i + 1} tidak boleh kosong.`);
        return;
      }
      if (!/^\d{4,6}$/.test(c.pin.trim())) {
        toast.error(`PIN untuk "${c.name}" harus berupa 4–6 digit angka.`);
        return;
      }
      if (seenPins.has(c.pin.trim())) {
        toast.error(`PIN "${c.pin}" digunakan lebih dari satu kasir. Gunakan PIN berbeda untuk setiap kasir.`);
        return;
      }
      seenPins.add(c.pin.trim());
    }

    if (ownerPin.trim() && !/^\d{4,6}$/.test(ownerPin.trim())) {
      toast.error("PIN Keamanan Pemilik harus 4–6 digit angka (atau kosongkan).");
      return;
    }

    setCurrentStep(4);
  };

  const handleOpenConfirm = () => {
    if (!selectedIndustry) {
      toast.error("Pilih jenis usaha terlebih dahulu!");
      setCurrentStep(2);
      return;
    }
    setIsAgreed(true);
    setIsConfirmModalOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (!selectedIndustry || !isAgreed) return;

    try {
      setIsSubmitting(true);

      // Jika user mengakses Trial Onboarding sebelum login, buat / hubungkan akun sesuai metode pilihan
      if (!user) {
        try {
          if (onboardingAuthMethod === "phone") {
            if (onboardingPassword.length < 6) {
              toast.error("Buat kata sandi minimal 6 karakter untuk akun Nomor HP Anda.");
              setIsSubmitting(false);
              return;
            }
            await registerWithPhonePassword(phoneNumber, onboardingPassword, ownerName);
          } else if (onboardingAuthMethod === "email") {
            if (!onboardingEmail.trim()) {
              toast.error("Masukkan alamat email Anda.");
              setIsSubmitting(false);
              return;
            }
            if (onboardingPassword.length < 6) {
              toast.error("Buat kata sandi minimal 6 karakter.");
              setIsSubmitting(false);
              return;
            }
            await registerWithEmailPassword(onboardingEmail, onboardingPassword, ownerName);
          } else {
            await signInWithGoogle();
          }
        } catch (authErr: any) {
          if (authErr?.code === "auth/popup-closed-by-user") {
            toast.info("Login dibatalkan. Data setup Anda tetap tersimpan di halaman ini.");
          } else {
            toast.error(translateFirebaseAuthError(authErr));
          }
          setIsSubmitting(false);
          return;
        }
      }

      const preset = INDUSTRY_ONBOARDING_PRESETS[selectedIndustry];
      const finalReceiptFooter =
        receiptFooter.trim() || preset?.defaultReceiptFooter || "Terima kasih atas kunjungan Anda!";

      const { storeCode, setupResult, subscription: evaluatedSub } = await completeOnboarding(
        selectedIndustry,
        {
          shopName: shopName.trim(),
          ownerName: ownerName.trim(),
          phoneNumber: phoneNumber.trim(),
          address: address.trim(),
          tagline: tagline.trim(),
          paperSize,
          taxPercentage: Number(taxPercentage) || 0,
          receiptFooter: finalReceiptFooter,
          ownerPin: ownerPin.trim() || undefined,
          bankName: bankName.trim() || undefined,
          bankAccountNumber: bankAccountNumber.trim() || undefined,
          bankAccountName: bankAccountName.trim() || undefined,
          initialCashierCount: cashierDrafts.length,
          tableCount: preset?.supportsTables ? tableCount : 0,
          trialWelcomeSeen: true,
        },
        {
          cashiers: cashierDrafts,
          tableCount: preset?.supportsTables ? tableCount : 0,
          includeIndustryCategories,
          includeSampleProducts,
        }
      );

      // Bersihkan draft setelah berhasil tersimpan
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }

      setIsConfirmModalOpen(false);
      setCompletedSummary({
        storeCode,
        setupResult,
        trialBlocked: Boolean(evaluatedSub?.trialBlocked),
        trialBlockReason: evaluatedSub?.trialBlockReason,
        trialBlockedHintEmail: evaluatedSub?.trialBlockedHintEmail,
      });
      if (evaluatedSub?.trialBlocked) {
        toast.info("Profil toko tersimpan (Paket Basic aktif — kuota trial perangkat sudah digunakan).");
      } else {
        toast.success("Setup awal usaha & Trial 30 Hari berhasil diaktifkan!");
      }

      try {
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore
      }
    } catch (error: any) {
      console.error(error);
      toast.error("Terjadi kesalahan: " + (error.message || "Silakan coba lagi"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedMeta = selectedIndustry ? INDUSTRY_METADATA[selectedIndustry] : null;
  const selectedPreset = selectedIndustry
    ? INDUSTRY_ONBOARDING_PRESETS[selectedIndustry]
    : INDUSTRY_ONBOARDING_PRESETS.universal;

  if (loading && !isTrialEntry) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-emerald-50/20 to-slate-50 flex flex-col items-center py-6 sm:py-10 px-3 sm:px-6">
      <div className="w-full max-w-4xl space-y-5 sm:space-y-6">
        {/* Top Utility Bar (untuk guest / trial entry) */}
        {!completedSummary && (
          <div className="flex items-center justify-between text-xs">
            <Link
              href={user ? "/dashboard" : "/"}
              className="inline-flex items-center gap-1.5 font-bold text-slate-500 hover:text-emerald-700 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{user ? "Kembali ke Dashboard" : "Beranda POS UMKM"}</span>
            </Link>

            {!user ? (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sudah Punya Akun? Masuk</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <Sparkles className="h-3 w-3 text-emerald-600" />
                <span>{user.email || shopProfile?.ownerName || "Akun Terhubung"}</span>
              </span>
            )}
          </div>
        )}

        {/* Header Branding */}
        {!completedSummary && (
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
              <Store className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 border border-amber-300 px-3 py-0.5 text-[10.5px] font-black text-amber-900">
                <Crown className="h-3 w-3 text-amber-600" />
                <span>
                  {isEditMode
                    ? "PENYESUAIAN SETUP USAHA"
                    : "TRIAL PRO 30 HARI GRATIS • SETUP CEPAT 1 MENIT"}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {isEditMode
                  ? "Atur Ulang Profil, Kasir & Modul Usaha"
                  : "Siapkan Toko Anda Sebelum Memulai Trial"}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 max-w-xl mx-auto">
                {currentStep === 1 &&
                  "Isi identitas usaha agar struk, nota WhatsApp, dan kode toko Anda langsung siap pakai."}
                {currentStep === 2 &&
                  "Pilih jenis usaha agar menu kasir, kategori, dan fitur operasional otomatis disesuaikan."}
                {currentStep === 3 &&
                  "Tentukan berapa jumlah kasir yang dibutuhkan beserta PIN login masing-masing staf."}
                {currentStep === 4 &&
                  "Atur ukuran kertas struk, pajak, dan siapkan data awal agar bisa langsung tes transaksi."}
              </p>
            </div>

            {/* 4-Step Interactive Stepper */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-2">
              {STEP_LABELS.map((step, index) => {
                const isActive = currentStep === step.id;
                const isDone = currentStep > step.id;
                const canJump = step.id < currentStep;

                return (
                  <React.Fragment key={step.id}>
                    <button
                      type="button"
                      disabled={!canJump}
                      onClick={() => canJump && setCurrentStep(step.id)}
                      className={`text-[11px] font-black px-2.5 sm:px-3 py-1 rounded-full transition-all flex items-center gap-1 ${
                        isActive
                          ? "bg-emerald-600 text-white shadow-xs"
                          : isDone
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer"
                          : "bg-slate-200/80 text-slate-500 cursor-default"
                      }`}
                    >
                      {isDone && <CheckCircle2 className="h-3 w-3" />}
                      <span className="hidden sm:inline">{step.label}</span>
                      <span className="sm:hidden">
                        {step.id}. {step.short}
                      </span>
                    </button>
                    {index < STEP_LABELS.length - 1 && (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* SUCCESS SCREEN */}
        {completedSummary && selectedIndustry && (
          <OnboardingSuccessCard
            shopName={shopName.trim()}
            industry={selectedIndustry}
            storeCode={completedSummary.storeCode}
            cashiers={cashierDrafts}
            setupResult={completedSummary.setupResult}
            trialBlocked={completedSummary.trialBlocked}
            trialBlockReason={completedSummary.trialBlockReason}
            trialBlockedHintEmail={completedSummary.trialBlockedHintEmail}
            onGoToDashboard={() => {
              window.location.href = completedSummary.trialBlocked ? "/pos" : "/dashboard";
            }}
            onGoToPos={() => {
              window.location.href = "/pos";
            }}
            onGoToUpgrade={() => {
              window.location.href = "/upgrade?reason=trial_expired";
            }}
          />
        )}

        {/* STEP 1: IDENTITAS USAHA */}
        {!completedSummary && currentStep === 1 && (
          <StepIdentity
            ownerName={ownerName}
            setOwnerName={setOwnerName}
            phoneNumber={phoneNumber}
            setPhoneNumber={setPhoneNumber}
            shopName={shopName}
            setShopName={setShopName}
            address={address}
            setAddress={setAddress}
            tagline={tagline}
            setTagline={setTagline}
            shopPlaceholder={selectedPreset.sampleShopPlaceholder}
            isAuthenticated={Boolean(user)}
            onSignOut={signOut}
            onNext={handleStep1Next}
          />
        )}

        {/* STEP 2: JENIS INDUSTRI */}
        {!completedSummary && currentStep === 2 && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Pilih Jenis Usaha / Modul Industri Anda
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Menu sidebar, kategori produk, dan fitur eksklusif (Antrian Dapur, Barista, Timbangan Laundry, Booking Salon, Barcode Retail) akan aktif otomatis.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentStep(1)}
                  className="self-start sm:self-auto rounded-xl text-xs gap-1 h-8"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Ubah Identitas</span>
                </Button>
              </div>

              <BusinessSelector
                onSelect={handleSelectIndustry}
                selectedIndustry={selectedIndustry}
                isLoading={isSubmitting}
              />

              <div className="pt-5 mt-5 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-slate-500 w-full sm:w-auto"
                  onClick={() => setCurrentStep(1)}
                  disabled={isSubmitting}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Kembali ke Identitas
                </Button>

                <Button
                  type="button"
                  size="lg"
                  className="w-full sm:w-auto h-11 px-6 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 rounded-xl"
                  onClick={handleStep2Next}
                  disabled={!selectedIndustry || isSubmitting}
                  data-testid="onboarding-step2-next"
                >
                  <span>Lanjut: Atur Jumlah Kasir</span>
                  <ChevronRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: JUMLAH KASIR & PIN */}
        {!completedSummary && currentStep === 3 && (
          <StepCashiers
            cashierCount={cashierCount}
            onChangeCashierCount={handleChangeCashierCount}
            cashiers={cashierDrafts}
            onChangeCashiers={setCashierDrafts}
            ownerPin={ownerPin}
            setOwnerPin={setOwnerPin}
            cashierRoleHint={selectedPreset.cashierRoleHint}
            isEditMode={isEditMode}
            onBack={() => setCurrentStep(2)}
            onNext={handleStep3Next}
          />
        )}

        {/* STEP 4: OPERASIONAL, STRUK & DATA AWAL */}
        {!completedSummary && currentStep === 4 && selectedIndustry && (
          <StepOperations
            industry={selectedIndustry}
            paperSize={paperSize}
            setPaperSize={setPaperSize}
            taxPercentage={taxPercentage}
            setTaxPercentage={setTaxPercentage}
            receiptFooter={receiptFooter}
            setReceiptFooter={setReceiptFooter}
            tableCount={tableCount}
            setTableCount={setTableCount}
            includeIndustryCategories={includeIndustryCategories}
            setIncludeIndustryCategories={setIncludeIndustryCategories}
            includeSampleProducts={includeSampleProducts}
            setIncludeSampleProducts={setIncludeSampleProducts}
            bankName={bankName}
            setBankName={setBankName}
            bankAccountNumber={bankAccountNumber}
            setBankAccountNumber={setBankAccountNumber}
            bankAccountName={bankAccountName}
            setBankAccountName={setBankAccountName}
            isSubmitting={isSubmitting}
            isAuthenticated={Boolean(user)}
            onBack={() => setCurrentStep(3)}
            onConfirm={handleOpenConfirm}
          />
        )}
      </div>

      {/* MODAL KONFIRMASI PENGATURAN AWAL & AKTIVASI TRIAL */}
      <AppModal
        open={isConfirmModalOpen}
        onOpenChange={setIsConfirmModalOpen}
        size="md"
        testId="onboarding-confirm-modal"
        icon={
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
          </div>
        }
        title="Konfirmasi Setup Awal & Trial 30 Hari"
        description="Periksa ringkasan konfigurasi usaha Anda. Semua pengaturan ini masih dapat diubah kapan saja di menu Pengaturan."
        bodyClassName="space-y-4"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsConfirmModalOpen(false)}
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-xl font-semibold text-xs bg-white"
            >
              Koreksi Lagi
            </Button>
            <Button
              type="button"
              disabled={!isAgreed || isSubmitting}
              onClick={handleFinalSubmit}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md shadow-emerald-600/20 text-xs gap-2"
              data-testid="onboarding-final-submit"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {user
                      ? "Menyiapkan Toko Anda..."
                      : onboardingAuthMethod === "google"
                      ? "Menghubungkan Google..."
                      : "Mendaftarkan Akun..."}
                  </span>
                </>
              ) : user ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Simpan &amp; Mulai Trial 30 Hari</span>
                </>
              ) : onboardingAuthMethod === "phone" ? (
                <>
                  <Smartphone className="h-4 w-4" />
                  <span>Daftar via No. HP &amp; Mulai Trial</span>
                </>
              ) : onboardingAuthMethod === "email" ? (
                <>
                  <Mail className="h-4 w-4" />
                  <span>Daftar via Email &amp; Mulai Trial</span>
                </>
              ) : (
                <>
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#fff" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#d1fae5" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#fde68a" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#fecdd3" />
                  </svg>
                  <span>Masuk dengan Google &amp; Aktifkan Trial</span>
                </>
              )}
            </Button>
          </div>
        }
      >
            {/* Summary Table */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 gap-2">
                <span className="text-slate-500">Nama Usaha:</span>
                <span className="font-bold text-slate-900 text-right">{shopName}</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 gap-2">
                <span className="text-slate-500">Pemilik & WhatsApp:</span>
                <span className="font-semibold text-slate-800 text-right">
                  {ownerName} ({phoneNumber})
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 gap-2">
                <span className="text-slate-500">Jenis Usaha:</span>
                <span className="font-black text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                  <span>{selectedMeta?.icon}</span>
                  <span>{selectedMeta?.shortName || selectedIndustry}</span>
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 gap-2">
                <span className="text-slate-500">Jumlah Akun Kasir:</span>
                <span className="font-bold text-slate-900 text-right">
                  {cashierDrafts.length} Kasir ({cashierDrafts.map((c) => c.name).slice(0, 3).join(", ")}
                  {cashierDrafts.length > 3 ? ` +${cashierDrafts.length - 3}` : ""})
                </span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 gap-2">
                <span className="text-slate-500">Struk & Pajak:</span>
                <span className="font-semibold text-slate-800 text-right">
                  Thermal {paperSize} • Pajak {taxPercentage}%
                  {selectedPreset.supportsTables && tableCount > 0 ? ` • ${tableCount} Meja` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Data Otomatis:</span>
                <span className="font-semibold text-emerald-700 text-right">
                  {[
                    includeIndustryCategories ? "Kategori Industri" : null,
                    includeSampleProducts ? "Contoh Produk" : null,
                  ]
                    .filter(Boolean)
                    .join(" + ") || "Mulai Kosong"}
                </span>
              </div>
            </div>

            {/* Pilihan Metode Pembuatan Akun (Saat Belum Login — Tanpa Wajib Email!) */}
            {!user && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-3 text-xs">
                <p className="font-extrabold text-emerald-950">
                  Pilih Cara Daftar Akun Pemilik:
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "phone" as const, label: "No. HP", icon: Smartphone },
                    { id: "email" as const, label: "Email", icon: Mail },
                    { id: "google" as const, label: "Google", icon: LogIn },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = onboardingAuthMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setOnboardingAuthMethod(m.id)}
                        className={`touch-press flex items-center justify-center gap-1.5 h-9 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                          active
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {onboardingAuthMethod === "phone" && (
                  <div className="space-y-2">
                    <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Nomor HP Login:</span>
                      <span className="font-mono font-bold text-slate-900">{phoneNumber}</span>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                        Buat Kata Sandi Akun (Min. 6 Karakter) *
                      </label>
                      <Input
                        type="password"
                        value={onboardingPassword}
                        onChange={(e) => setOnboardingPassword(e.target.value)}
                        placeholder="Minimal 6 karakter (angka/huruf)"
                        className="h-9.5 bg-white text-xs rounded-xl"
                      />
                    </div>
                  </div>
                )}

                {onboardingAuthMethod === "email" && (
                  <div className="space-y-2">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                        Alamat Email *
                      </label>
                      <Input
                        type="email"
                        value={onboardingEmail}
                        onChange={(e) => setOnboardingEmail(e.target.value)}
                        placeholder="nama@usaha.com"
                        className="h-9.5 bg-white text-xs rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-[11px]">
                        Buat Kata Sandi (Min. 6 Karakter) *
                      </label>
                      <Input
                        type="password"
                        value={onboardingPassword}
                        onChange={(e) => setOnboardingPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-9.5 bg-white text-xs rounded-xl"
                      />
                    </div>
                  </div>
                )}

                {onboardingAuthMethod === "google" && (
                  <p className="text-[11px] text-slate-600 leading-snug">
                    1 klik masuk menggunakan akun Google Anda — seluruh setup di atas otomatis tersimpan.
                  </p>
                )}
              </div>
            )}

            {/* Trial Benefit Notice */}
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-950 text-xs">
              <Crown className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-snug text-[11.5px]">
                <strong>Trial PRO 30 Hari Gratis:</strong> Akses penuh seluruh fitur modul{" "}
                <strong>{selectedMeta?.name}</strong>, multi-kasir, kalkulator HPP, laporan laba rugi, tanpa kartu kredit.
              </p>
            </div>

            {/* Agreement Checkbox */}
            <label className="flex items-start gap-3 cursor-pointer select-none group">
              <input
                type="checkbox"
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-700 group-hover:text-slate-900 leading-snug">
                Saya menyetujui konfigurasi usaha, akun kasir, dan modul industri di atas untuk memulai operasional POS UMKM Pro.
              </span>
            </label>
      </AppModal>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-slate-50">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
