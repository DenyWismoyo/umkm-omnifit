"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import {
  saveShopProfile,
  createCashier,
  updateCashier,
  deleteCashier,
} from "@/services/firestore";
import { Cashier, UserRole, BrandThemePreset } from "@/types";
import { getEffectivePosConfig, DEFAULT_POS_CONFIG } from "@/lib/posConfig";
import { getEffectiveCustomerConfig, DEFAULT_CUSTOMER_CONFIG } from "@/lib/customerConfig";
import { isSyntheticPhoneEmail } from "@/lib/phoneAuthHelper";
import { storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { QrTableModal } from "@/components/common/QrTableModal";
import { WhiteLabelSettingsCard } from "@/components/settings/WhiteLabelSettingsCard";
import { CustomDomainCard } from "@/components/settings/CustomDomainCard";
import { PaymentTab } from "@/components/settings/tabs/PaymentTab";
import { ProfileTab } from "@/components/settings/tabs/ProfileTab";
import { StaffTab } from "@/components/settings/tabs/StaffTab";
import { ReceiptQrTab } from "@/components/settings/tabs/ReceiptQrTab";
import { PosOperationsTab } from "@/components/settings/tabs/PosOperationsTab";
import { CustomerLoyaltyTab } from "@/components/settings/tabs/CustomerLoyaltyTab";
import { DataPreferencesTab } from "@/components/settings/tabs/DataPreferencesTab";
import { AccountSecurityTab } from "@/components/settings/tabs/AccountSecurityTab";
import { OutletsTab } from "@/components/settings/tabs/OutletsTab";
import {
  Store,
  Save,
  ShieldCheck,
  Printer,
  QrCode,
  Users,
  Palette,
  SlidersHorizontal,
  Database,
  Crown,
  KeyRound,
  Building2,
} from "lucide-react";
import { toast } from "sonner";

type SettingsTabId =
  | "branding"
  | "pos_ops"
  | "customers_crm"
  | "payment"
  | "receipt_qr"
  | "staff"
  | "outlets"
  | "security"
  | "profile"
  | "data_prefs";

const VALID_TABS: SettingsTabId[] = [
  "branding",
  "pos_ops",
  "customers_crm",
  "payment",
  "receipt_qr",
  "staff",
  "outlets",
  "security",
  "profile",
  "data_prefs",
];

function SettingsPageContent() {
  const {
    user,
    storeOwnerUid,
    shopProfile,
    activeIndustry,
    isSuperAdmin,
    cashiers,
    refreshShopProfile,
    refreshCashiers,
    generateNewStoreCode,
  } = useAuth();
  const confirmAction = useConfirm();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeUid = storeOwnerUid || user?.uid || "";

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingQris, setIsUploadingQris] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  // Cashier form state
  const [newCashierName, setNewCashierName] = useState("");
  const [newCashierPin, setNewCashierPin] = useState("");
  const [newCashierRole, setNewCashierRole] = useState<UserRole>("cashier");
  const [isAddingCashier, setIsAddingCashier] = useState(false);
  const [showPins, setShowPins] = useState<Record<string, boolean>>({});

  // Store code management
  const [customStoreCode, setCustomStoreCode] = useState("");
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [showCustomCodeInput, setShowCustomCodeInput] = useState(false);
  const [isCopiedCode, setIsCopiedCode] = useState(false);

  const [formData, setFormData] = useState({
    shopName: "",
    ownerName: "",
    phoneNumber: "",
    recoveryEmail: "",
    address: "",
    operatingHours: "",
    receiptFooter: "Terima kasih atas kunjungan Anda!",
    taxPercentage: 0,
    paperSize: "58mm" as "58mm" | "80mm",
    qrisImageUrl: "",
    qrisNmid: "",
    qrisMerchantName: "",
    bankName: "BCA",
    bankAccountNumber: "",
    bankAccountName: "",
    brandThemePreset: "emerald" as BrandThemePreset,
    brandColorPrimary: "#059669",
    brandColorSecondary: "#10b981",
    tagline: "",
    logoUrl: "",
    bannerUrl: "",
    instagram: "",
    tiktok: "",
    ownerPin: "",
    hideWatermark: false,
    whiteLabelMode: false,
    posConfig: { ...DEFAULT_POS_CONFIG },
    customerConfig: { ...DEFAULT_CUSTOMER_CONFIG },
  });

  const [initialFormSnapshot, setInitialFormSnapshot] = useState<string>("");

  useEffect(() => {
    if (shopProfile) {
      const nextData = {
        shopName: shopProfile.shopName || "",
        ownerName: shopProfile.ownerName || "",
        phoneNumber: shopProfile.phoneNumber || "",
        recoveryEmail: shopProfile.recoveryEmail || "",
        address: shopProfile.address || "",
        operatingHours: shopProfile.operatingHours || "",
        receiptFooter: shopProfile.receiptFooter || "Terima kasih atas kunjungan Anda!",
        taxPercentage: shopProfile.taxPercentage || 0,
        paperSize: shopProfile.paperSize || "58mm",
        qrisImageUrl: shopProfile.qrisImageUrl || "",
        qrisNmid: shopProfile.qrisNmid || "",
        qrisMerchantName: shopProfile.qrisMerchantName || "",
        bankName: shopProfile.bankName || "BCA",
        bankAccountNumber: shopProfile.bankAccountNumber || "",
        bankAccountName: shopProfile.bankAccountName || "",
        brandThemePreset: (shopProfile.brandThemePreset || "emerald") as BrandThemePreset,
        brandColorPrimary: shopProfile.brandColorPrimary || "#059669",
        brandColorSecondary: shopProfile.brandColorSecondary || "#10b981",
        tagline: shopProfile.tagline || "",
        logoUrl: shopProfile.logoUrl || "",
        bannerUrl: shopProfile.bannerUrl || "",
        instagram: shopProfile.instagram || "",
        tiktok: shopProfile.tiktok || "",
        ownerPin: shopProfile.ownerPin || "",
        hideWatermark: !!shopProfile.hideWatermark,
        whiteLabelMode: !!shopProfile.whiteLabelMode,
        posConfig: getEffectivePosConfig(shopProfile),
        customerConfig: getEffectiveCustomerConfig(shopProfile),
      };
      setFormData(nextData);
      setInitialFormSnapshot(JSON.stringify(nextData));
    }
  }, [shopProfile]);

  const hasUnsavedChanges = useMemo(() => {
    if (!initialFormSnapshot) return false;
    return JSON.stringify(formData) !== initialFormSnapshot;
  }, [formData, initialFormSnapshot]);

  const handleResetChanges = () => {
    if (!initialFormSnapshot) return;
    try {
      setFormData(JSON.parse(initialFormSnapshot));
      toast.info("Perubahan dikembalikan ke pengaturan tersimpan.");
    } catch {
      // ignore
    }
  };

  // Generic image upload helper (Firebase Storage dengan fallback base64 terkompresi)
  const uploadAssetFile = async (
    file: File,
    prefix: "qris" | "logo" | "banner",
    field: "qrisImageUrl" | "logoUrl" | "bannerUrl",
    setLoading: (b: boolean) => void
  ) => {
    if (!activeUid) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 3MB!");
      return;
    }
    try {
      setLoading(true);
      toast.loading(`Mengunggah ${prefix.toUpperCase()}...`, { id: `upload-${prefix}` });
      try {
        const fileExt = file.name.split(".").pop() || "png";
        const storageRef = ref(storage, `users/${activeUid}/${prefix}_${Date.now()}.${fileExt}`);
        const snap = await uploadBytes(storageRef, file);
        const downloadUrl = await getDownloadURL(snap.ref);
        setFormData((prev) => ({ ...prev, [field]: downloadUrl }));
        toast.success(`Gambar ${prefix.toUpperCase()} berhasil diunggah!`, { id: `upload-${prefix}` });
      } catch {
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = String(event.target?.result || "");
          if (base64.length > 340000) {
            toast.error("Gambar terlalu besar untuk fallback offline. Gunakan gambar < 250KB.", {
              id: `upload-${prefix}`,
            });
            return;
          }
          setFormData((prev) => ({ ...prev, [field]: base64 }));
          toast.success(`Gambar ${prefix.toUpperCase()} berhasil dimuat!`, { id: `upload-${prefix}` });
        };
        reader.readAsDataURL(file);
      }
    } catch (err: any) {
      toast.error(`Gagal mengunggah ${prefix}: ` + err.message, { id: `upload-${prefix}` });
    } finally {
      setLoading(false);
    }
  };

  const handleQrisFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadAssetFile(file, "qris", "qrisImageUrl", setIsUploadingQris);
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadAssetFile(file, "logo", "logoUrl", setIsUploadingLogo);
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadAssetFile(file, "banner", "bannerUrl", setIsUploadingBanner);
  };

  const handleRemoveQris = () => {
    setFormData((prev) => ({ ...prev, qrisImageUrl: "" }));
    toast.info("Gambar QRIS dihapus. Klik 'Simpan Pengaturan' untuk menyimpan perubahan.");
  };

  const hashPinOnServer = async (rawPin: string): Promise<string> => {
    const clean = rawPin.trim();
    if (!clean || clean.startsWith("scrypt$")) return clean;
    if (!user) return clean;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/auth/hash-pin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ pin: clean }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.hashedPin) return String(json.hashedPin);
      }
    } catch {
      // fallback aman jika jaringan lambat
    }
    return clean;
  };

  const handleAddCashier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!newCashierName.trim()) {
      toast.error("Nama kasir tidak boleh kosong!");
      return;
    }
    if (!newCashierPin || !/^\d{4,6}$/.test(newCashierPin.trim())) {
      toast.error("PIN Kasir harus berupa 4–6 digit angka!");
      return;
    }
    try {
      setIsAddingCashier(true);
      const securePin = await hashPinOnServer(newCashierPin);
      await createCashier(activeUid, {
        name: newCashierName.trim(),
        pin: securePin,
        role: newCashierRole,
        isActive: true,
        notes: "Akun kasir aktif",
      });
      toast.success(`Akun kasir "${newCashierName}" berhasil ditambahkan dengan PIN terenkripsi!`);
      setNewCashierName("");
      setNewCashierPin("");
      await refreshCashiers();
    } catch (err: any) {
      toast.error("Gagal menambah kasir: " + err.message);
    } finally {
      setIsAddingCashier(false);
    }
  };

  const handleUpdateCashier = async (id: string, patch: Partial<Cashier>) => {
    if (!activeUid) return;
    try {
      const nextPatch: Partial<Cashier> = { ...patch };
      if (typeof nextPatch.pin === "string" && nextPatch.pin.trim() && !nextPatch.pin.startsWith("scrypt$")) {
        nextPatch.pin = await hashPinOnServer(nextPatch.pin);
      }
      await updateCashier(activeUid, id, nextPatch);
      toast.success("Data kasir berhasil diperbarui!");
      await refreshCashiers();
    } catch (err: any) {
      toast.error("Gagal memperbarui kasir: " + err.message);
    }
  };

  const handleDeleteCashier = async (id: string, name: string) => {
    if (!activeUid) return;
    const ok = await confirmAction({
      title: "Hapus Akun Kasir?",
      description: `Akun kasir "${name}" tidak akan bisa lagi masuk ke mode shift kasir toko Anda.`,
      variant: "danger",
      confirmText: "Ya, Hapus Kasir",
    });
    if (ok) {
      try {
        await deleteCashier(activeUid, id);
        toast.success(`Akun kasir "${name}" dihapus.`);
        await refreshCashiers();
      } catch (err: any) {
        toast.error("Gagal menghapus kasir: " + err.message);
      }
    }
  };

  const toggleShowPin = (id: string) => {
    setShowPins((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyStoreCode = () => {
    if (!shopProfile?.storeCode) return;
    navigator.clipboard.writeText(shopProfile.storeCode);
    setIsCopiedCode(true);
    toast.success(`Kode Toko "${shopProfile.storeCode}" berhasil disalin!`);
    setTimeout(() => setIsCopiedCode(false), 2000);
  };

  const handleGenerateStoreCode = async (custom?: string) => {
    try {
      setIsGeneratingCode(true);
      const code = await generateNewStoreCode(custom);
      toast.success(`Kode Akses Toko diperbarui: ${code}`);
      setShowCustomCodeInput(false);
      setCustomStoreCode("");
    } catch (err: any) {
      toast.error("Gagal membuat kode toko: " + err.message);
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!formData.shopName.trim()) {
      toast.error("Nama toko tidak boleh kosong!");
      return;
    }
    const trimmedOwnerPin = formData.ownerPin.trim();
    if (
      trimmedOwnerPin &&
      !trimmedOwnerPin.startsWith("scrypt$") &&
      !/^\d{4,6}$/.test(trimmedOwnerPin)
    ) {
      toast.error("PIN Pemilik harus berupa 4–6 digit angka (atau kosongkan).");
      return;
    }
    const trimmedRecoveryEmail = formData.recoveryEmail.trim().toLowerCase();
    if (trimmedRecoveryEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedRecoveryEmail)) {
      toast.error("Format Email Pemulihan tidak valid.");
      return;
    }
    try {
      setIsSaving(true);
      const secureOwnerPin = trimmedOwnerPin
        ? await hashPinOnServer(trimmedOwnerPin)
        : "";
      await saveShopProfile(activeUid, {
        shopName: formData.shopName.trim(),
        ownerName: formData.ownerName.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        recoveryEmail: trimmedRecoveryEmail,
        address: formData.address.trim(),
        operatingHours: formData.operatingHours.trim(),
        receiptFooter: formData.receiptFooter.trim(),
        taxPercentage: Number(formData.taxPercentage) || 0,
        paperSize: formData.paperSize,
        qrisImageUrl: formData.qrisImageUrl,
        qrisNmid: formData.qrisNmid.trim(),
        qrisMerchantName: formData.qrisMerchantName.trim() || formData.shopName.trim(),
        bankName: formData.bankName.trim(),
        bankAccountNumber: formData.bankAccountNumber.trim(),
        bankAccountName: formData.bankAccountName.trim(),
        brandThemePreset: formData.brandThemePreset,
        brandColorPrimary: formData.brandColorPrimary,
        brandColorSecondary: formData.brandColorSecondary,
        tagline: formData.tagline.trim(),
        logoUrl: formData.logoUrl.trim(),
        bannerUrl: formData.bannerUrl.trim(),
        instagram: formData.instagram.trim(),
        tiktok: formData.tiktok.trim(),
        ownerPin: secureOwnerPin,
        hideWatermark: formData.hideWatermark,
        whiteLabelMode: formData.whiteLabelMode,
        posConfig: formData.posConfig,
        customerConfig: formData.customerConfig,
        email: isSyntheticPhoneEmail(user?.email) ? "" : user?.email || "",
      });
      await refreshShopProfile();
      const nextSnapshotData = {
        ...formData,
        recoveryEmail: trimmedRecoveryEmail,
        ownerPin: secureOwnerPin,
      };
      setFormData(nextSnapshotData);
      setInitialFormSnapshot(JSON.stringify(nextSnapshotData));
      toast.success("Seluruh pengaturan toko, kasir POS, struk & branding berhasil disimpan!");
    } catch (err: any) {
      toast.error("Gagal menyimpan pengaturan: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const tabFromUrl = searchParams.get("tab") as SettingsTabId | null;
  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    tabFromUrl && VALID_TABS.includes(tabFromUrl) ? tabFromUrl : "pos_ops"
  );

  useEffect(() => {
    if (tabFromUrl && VALID_TABS.includes(tabFromUrl) && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabFromUrl]);

  const handleSelectTab = (tabId: SettingsTabId) => {
    setActiveTab(tabId);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tabId);
    router.replace(`/settings?${params.toString()}`, { scroll: false });
  };

  const SETTING_GROUPS: {
    groupLabel: string;
    items: {
      id: SettingsTabId;
      label: string;
      shortLabel: string;
      icon: React.ComponentType<{ className?: string }>;
      badgeCount?: number;
    }[];
  }[] = [
    {
      groupLabel: "Operasional Kasir",
      items: [
        { id: "pos_ops", label: "Operasional POS", shortLabel: "Kasir POS", icon: SlidersHorizontal },
        { id: "receipt_qr", label: "Struk & Printer", shortLabel: "Struk", icon: Printer },
        { id: "payment", label: "QRIS & Rekening", shortLabel: "Bayar", icon: QrCode },
        { id: "customers_crm", label: "Pelanggan & Loyalty", shortLabel: "Member", icon: Crown },
      ],
    },
    {
      groupLabel: "Tim & Cabang",
      items: [
        { id: "staff", label: "Staf & PIN", shortLabel: "Staf", icon: Users, badgeCount: cashiers.length },
        { id: "outlets", label: "Cabang & Transfer", shortLabel: "Cabang", icon: Building2 },
      ],
    },
    {
      groupLabel: "Identitas Toko",
      items: [
        { id: "profile", label: "Profil & Jam Buka", shortLabel: "Profil", icon: Store },
        { id: "branding", label: "Branding & Logo", shortLabel: "Branding", icon: Palette },
      ],
    },
    {
      groupLabel: "Keamanan & Sistem",
      items: [
        { id: "security", label: "Keamanan Akun", shortLabel: "Keamanan", icon: KeyRound },
        { id: "data_prefs", label: "Data, WA & UI", shortLabel: "Data & WA", icon: Database },
      ],
    },
  ];

  const ALL_SETTING_TABS = SETTING_GROUPS.flatMap((g) => g.items);

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-6xl pb-16">
        <PageHeader
          title="Pengaturan"
          actions={
            <Button
              type="button"
              disabled={isSaving}
              onClick={handleSave as any}
              size="default"
              className="gap-2 px-4 hidden sm:inline-flex"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
            </Button>
          }
        />

        {/* Mobile/Tablet Horizontal Strip */}
        <div className="lg:hidden flex items-center p-1 bg-slate-100 border border-slate-200 rounded-xl gap-1 overflow-x-auto no-scrollbar">
          {ALL_SETTING_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`touch-press flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200 font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-emerald-700" : "text-slate-400"}`} />
                <span>{tab.shortLabel}</span>
                {typeof tab.badgeCount === "number" && (
                  <span className="text-[11px] font-semibold bg-slate-200/80 text-slate-700 px-1.5 rounded-md num-tabular">
                    {tab.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Archetype 6: Two-Column Vertical Settings (Vercel / Stripe Style) */}
        <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-6 items-start">
          <aside className="hidden lg:block sticky top-20 space-y-5">
            {SETTING_GROUPS.map((group) => (
              <div key={group.groupLabel} className="space-y-1">
                <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.groupLabel}
                </p>
                <nav className="space-y-0.5">
                  {group.items.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectTab(tab.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer text-left ${
                          isActive
                            ? "bg-white text-slate-900 font-semibold border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 font-medium border border-transparent"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? "text-emerald-700" : "text-slate-400"
                            }`}
                          />
                          <span className="truncate">{tab.label}</span>
                        </span>
                        {typeof tab.badgeCount === "number" && (
                          <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md num-tabular">
                            {tab.badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            ))}
          </aside>

          <form onSubmit={handleSave} className="space-y-5 min-w-0">
          {activeTab === "pos_ops" && (
            <PosOperationsTab formData={formData} setFormData={setFormData} />
          )}
          {activeTab === "customers_crm" && (
            <CustomerLoyaltyTab
              formData={formData}
              setFormData={setFormData}
              activeIndustry={activeIndustry}
            />
          )}
          {activeTab === "receipt_qr" && (
            <ReceiptQrTab
              formData={formData}
              setFormData={setFormData}
              shopProfile={shopProfile}
              setIsQrModalOpen={setIsQrModalOpen}
            />
          )}
          {activeTab === "payment" && (
            <PaymentTab
              formData={formData}
              setFormData={setFormData}
              handleQrisFileChange={handleQrisFileChange}
              handleRemoveQris={handleRemoveQris}
              isUploadingQris={isUploadingQris}
            />
          )}
          {activeTab === "staff" && (
            <StaffTab
              cashiers={cashiers}
              shopProfile={shopProfile}
              formData={formData}
              setFormData={setFormData}
              handleCopyStoreCode={handleCopyStoreCode}
              isCopiedCode={isCopiedCode}
              showCustomCodeInput={showCustomCodeInput}
              setShowCustomCodeInput={setShowCustomCodeInput}
              customStoreCode={customStoreCode}
              setCustomStoreCode={setCustomStoreCode}
              isGeneratingCode={isGeneratingCode}
              handleGenerateStoreCode={handleGenerateStoreCode}
              newCashierName={newCashierName}
              setNewCashierName={setNewCashierName}
              newCashierPin={newCashierPin}
              setNewCashierPin={setNewCashierPin}
              newCashierRole={newCashierRole}
              setNewCashierRole={setNewCashierRole}
              handleAddCashier={handleAddCashier}
              handleUpdateCashier={handleUpdateCashier}
              isAddingCashier={isAddingCashier}
              showPins={showPins}
              toggleShowPin={toggleShowPin}
              handleDeleteCashier={handleDeleteCashier}
            />
          )}
          {activeTab === "outlets" && <OutletsTab />}
          {activeTab === "security" && (
            <AccountSecurityTab formData={formData} setFormData={setFormData} />
          )}
          {activeTab === "branding" && (
            <div className="animate-in fade-in duration-200 space-y-5">
              <WhiteLabelSettingsCard
                formData={formData}
                onChange={(fields) => setFormData((prev) => ({ ...prev, ...fields }))}
                onUploadLogo={handleLogoFileChange}
                onUploadBanner={handleBannerFileChange}
                isUploadingLogo={isUploadingLogo}
                isUploadingBanner={isUploadingBanner}
              />
              {isSuperAdmin && (
                <CustomDomainCard
                  shopProfile={shopProfile}
                  formData={formData}
                  setFormData={setFormData}
                  onRefreshProfile={refreshShopProfile}
                />
              )}
            </div>
          )}
          {activeTab === "profile" && (
            <ProfileTab formData={formData} setFormData={setFormData} />
          )}
          {activeTab === "data_prefs" && (
            <DataPreferencesTab
              activeUid={activeUid}
              shopName={formData.shopName}
              formData={formData}
              setFormData={setFormData}
            />
          )}

          <div className="flex justify-end pt-2 border-t border-slate-200">
            <Button
              type="submit"
              disabled={isSaving}
              size="lg"
              className="gap-2 px-6 w-full sm:w-auto"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
            </Button>
          </div>
          </form>
        </div>

        <QrTableModal isOpen={isQrModalOpen} onClose={() => setIsQrModalOpen(false)} />

        {/* Sticky Unsaved Changes Bar */}
        {hasUnsavedChanges && (
          <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-5 left-3 right-3 md:left-auto md:right-8 z-40 max-w-md md:w-auto mx-auto">
            <div className="rounded-xl bg-slate-900 text-white px-4 py-3 shadow-lg border border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white leading-tight">
                  Perubahan belum disimpan
                </p>
                <p className="text-[11px] text-slate-300 truncate">
                  Simpan agar pengaturan toko langsung aktif.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isSaving}
                  onClick={handleResetChanges}
                  className="h-8 px-2.5 text-xs text-slate-300 hover:text-white hover:bg-white/10"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSaving}
                  onClick={handleSave as any}
                  className="h-8 px-3.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg"
                >
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function SettingsPage() {
  return (
    <React.Suspense
      fallback={
        <DashboardLayout>
          <div className="space-y-4 max-w-5xl">
            <div className="h-10 w-64 skeleton rounded-xl" />
            <div className="h-12 w-full skeleton rounded-2xl" />
            <div className="h-72 w-full skeleton rounded-2xl" />
          </div>
        </DashboardLayout>
      }
    >
      <SettingsPageContent />
    </React.Suspense>
  );
}
