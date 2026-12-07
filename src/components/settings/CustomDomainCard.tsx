"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebase";
import {
  CNAME_TARGET_HOST,
  isValidCustomDomain,
  normalizeHostname,
} from "@/lib/whitelabelConfig";
import type { SuperAdminTenantItem } from "@/app/api/domains/tenants/route";
import {
  Globe,
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  Trash2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Server,
  Crown,
  Search,
  Building2,
} from "lucide-react";
import { toast } from "sonner";

interface CustomDomainCardProps {
  shopProfile: any;
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  onRefreshProfile: () => Promise<void>;
}

function extractDnsHostLabel(hostname: string): string {
  const clean = normalizeHostname(hostname);
  const parts = clean.split(".");
  if (parts.length <= 2) return "@";
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (
    ["co.id", "or.id", "ac.id", "go.id", "my.id", "biz.id", "web.id", "co.uk", "com.au"].includes(
      lastTwo
    )
  ) {
    if (parts.length <= 3) return "@";
    return parts.slice(0, parts.length - 3).join(".");
  }
  return parts.slice(0, parts.length - 2).join(".");
}

export function CustomDomainCard({
  shopProfile,
  formData,
  setFormData,
  onRefreshProfile,
}: CustomDomainCardProps) {
  const { user, isSuperAdmin } = useAuth();

  // Defense-in-depth: panel ini mutlak hanya tampil untuk super_admin
  const [tenants, setTenants] = useState<SuperAdminTenantItem[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [tenantSearch, setTenantSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState<string>(user?.uid || "");

  const [domainInput, setDomainInput] = useState<string>(shopProfile?.customDomain || "");
  const [landingMode, setLandingMode] = useState<"login" | "menu">(
    shopProfile?.customDomainLandingMode === "menu" ? "menu" : "login"
  );
  const [isSavingDomain, setIsSavingDomain] = useState(false);
  const [isVerifyingDns, setIsVerifyingDns] = useState(false);
  const [isRemovingDomain, setIsRemovingDomain] = useState(false);
  const [dnsDiagnostics, setDnsDiagnostics] = useState<{
    verified: boolean;
    message: string;
    detectedCnames?: string[];
    detectedIps?: string[];
  } | null>(null);
  const [showModelBPanel, setShowModelBPanel] = useState(false);

  const getBearerHeader = useCallback(async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const loadTenants = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      setLoadingTenants(true);
      const authHeaders = await getBearerHeader();
      const res = await fetch("/api/domains/tenants", { headers: authHeaders });
      const json = await res.json();
      if (res.ok && Array.isArray(json.tenants)) {
        setTenants(json.tenants);
      }
    } catch {
      // ignore non-blocking list failure
    } finally {
      setLoadingTenants(false);
    }
  }, [isSuperAdmin, getBearerHeader]);

  useEffect(() => {
    if (isSuperAdmin) {
      if (!selectedUid && user?.uid) {
        setSelectedUid(user.uid);
      }
      void loadTenants();
    }
  }, [isSuperAdmin, user?.uid, selectedUid, loadTenants]);

  const activeTargetTenant = useMemo(() => {
    const found = tenants.find((t) => t.uid === selectedUid);
    if (found) return found;
    if (user?.uid && (!selectedUid || selectedUid === user.uid)) {
      return {
        uid: user.uid,
        shopName: formData.shopName || shopProfile?.shopName || "Toko Anda",
        ownerName: formData.ownerName || shopProfile?.ownerName || "",
        email: user.email || "",
        storeCode: shopProfile?.storeCode || "",
        industry: shopProfile?.industry || "universal",
        customDomain: shopProfile?.customDomain || "",
        customDomainLandingMode:
          shopProfile?.customDomainLandingMode === "menu" ? ("menu" as const) : ("login" as const),
        customDomainVerified: Boolean(shopProfile?.customDomainVerified),
        whiteLabelMode: Boolean(formData.whiteLabelMode),
        logoUrl: formData.logoUrl || "",
        tagline: formData.tagline || "",
        brandColorPrimary: formData.brandColorPrimary || "#059669",
        brandColorSecondary: formData.brandColorSecondary || "#10b981",
        hideWatermark: Boolean(formData.hideWatermark),
      };
    }
    return null;
  }, [tenants, selectedUid, user, formData, shopProfile]);

  useEffect(() => {
    if (activeTargetTenant) {
      setDomainInput(activeTargetTenant.customDomain || "");
      setLandingMode(activeTargetTenant.customDomainLandingMode === "menu" ? "menu" : "login");
      setDnsDiagnostics(null);
    }
  }, [activeTargetTenant?.uid, activeTargetTenant?.customDomain, activeTargetTenant?.customDomainLandingMode]);

  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.shopName.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.storeCode.toLowerCase().includes(q) ||
        t.customDomain.toLowerCase().includes(q)
    );
  }, [tenants, tenantSearch]);

  const activeCustomDomainTenants = useMemo(
    () => tenants.filter((t) => Boolean(t.customDomain)),
    [tenants]
  );

  if (!isSuperAdmin) {
    return null;
  }

  const targetUid = activeTargetTenant?.uid || user?.uid || "";
  const isEditingOwnStore = targetUid === user?.uid;
  const savedDomain = normalizeHostname(activeTargetTenant?.customDomain || "");
  const isVerified = Boolean(activeTargetTenant?.customDomainVerified);
  const activePreviewDomain = normalizeHostname(domainInput || savedDomain);
  const dnsHostLabel = activePreviewDomain ? extractDnsHostLabel(activePreviewDomain) : "pos";

  const handleSaveDomain = async () => {
    const clean = normalizeHostname(domainInput);
    if (!isValidCustomDomain(clean)) {
      toast.error(
        "Format domain tidak valid. Gunakan subdomain/domain aktif, misal: pos.namausaha.com"
      );
      return;
    }

    try {
      setIsSavingDomain(true);
      const authHeaders = await getBearerHeader();
      const res = await fetch("/api/domains/manage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          targetOwnerUid: targetUid,
          customDomain: clean,
          landingMode,
          ...(isEditingOwnStore
            ? {
                shopName: formData.shopName,
                tagline: formData.tagline,
                logoUrl: formData.logoUrl,
                bannerUrl: formData.bannerUrl,
                brandColorPrimary: formData.brandColorPrimary,
                brandColorSecondary: formData.brandColorSecondary,
                hideWatermark: formData.hideWatermark,
              }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal menyimpan custom domain.");
      }
      setDomainInput(clean);
      if (isEditingOwnStore) {
        setFormData((prev: any) => ({ ...prev, whiteLabelMode: true }));
        await onRefreshProfile();
      }
      await loadTenants();
      toast.success(
        `Domain "${clean}" berhasil dipasang untuk ${activeTargetTenant?.shopName || "toko target"}!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan domain.");
    } finally {
      setIsSavingDomain(false);
    }
  };

  const handleVerifyDns = async () => {
    try {
      setIsVerifyingDns(true);
      const authHeaders = await getBearerHeader();
      const res = await fetch("/api/domains/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({ targetOwnerUid: targetUid }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal memeriksa DNS.");
      }
      setDnsDiagnostics({
        verified: Boolean(json.verified),
        message: json.message,
        detectedCnames: json.detectedCnames,
        detectedIps: json.detectedIps,
      });
      if (isEditingOwnStore) {
        await onRefreshProfile();
      }
      await loadTenants();
      if (json.verified) {
        toast.success(json.message);
      } else {
        toast.warning(json.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal memverifikasi DNS.");
    } finally {
      setIsVerifyingDns(false);
    }
  };

  const handleRemoveDomain = async () => {
    try {
      setIsRemovingDomain(true);
      const authHeaders = await getBearerHeader();
      const res = await fetch(
        `/api/domains/manage?targetOwnerUid=${encodeURIComponent(targetUid)}`,
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal melepas domain.");
      }
      setDomainInput("");
      setDnsDiagnostics(null);
      if (isEditingOwnStore) {
        await onRefreshProfile();
      }
      await loadTenants();
      toast.success("Custom Domain berhasil dilepas.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal melepas domain.");
    } finally {
      setIsRemovingDomain(false);
    }
  };

  const copyText = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    toast.success(`${label} disalin ke clipboard!`);
  };

  const buildModelBEnvTemplate = () => {
    const t = activeTargetTenant;
    const appName = t?.shopName || "Nama Usaha Klien";
    const domainUrl = activePreviewDomain
      ? `https://${activePreviewDomain}`
      : "https://pos.namausaha.com";
    return [
      `NEXT_PUBLIC_WL_MODE=dedicated`,
      `NEXT_PUBLIC_WL_APP_NAME="${appName}"`,
      `NEXT_PUBLIC_WL_SHORT_NAME="${appName.slice(0, 14)}"`,
      `NEXT_PUBLIC_WL_COMPANY_NAME="${appName}"`,
      `NEXT_PUBLIC_WL_TAGLINE="${t?.tagline || "Sistem Kasir & Manajemen Outlet Resmi"}"`,
      `NEXT_PUBLIC_WL_APP_URL="${domainUrl}"`,
      `NEXT_PUBLIC_WL_PRIMARY_COLOR="${t?.brandColorPrimary || "#059669"}"`,
      `NEXT_PUBLIC_WL_SECONDARY_COLOR="${t?.brandColorSecondary || "#10b981"}"`,
      t?.logoUrl ? `NEXT_PUBLIC_WL_LOGO_URL="${t.logoUrl}"` : `# NEXT_PUBLIC_WL_LOGO_URL=`,
      t?.logoUrl ? `NEXT_PUBLIC_WL_FAVICON_URL="${t.logoUrl}"` : `# NEXT_PUBLIC_WL_FAVICON_URL=`,
      `NEXT_PUBLIC_WL_HIDE_PLATFORM_BRANDING=true`,
      `NEXT_PUBLIC_WL_LANDING_MODE=${landingMode}`,
      t?.storeCode
        ? `NEXT_PUBLIC_WL_DEFAULT_STORE_CODE=${t.storeCode}`
        : `# NEXT_PUBLIC_WL_DEFAULT_STORE_CODE=`,
    ].join("\n");
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
      <CardHeader className="pb-3.5 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white">
        <CardTitle className="text-sm sm:text-base flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-black">
            <Globe className="h-4 w-4 text-emerald-400" />
            <span>Panel Custom Domain &amp; White-Label (Model A &amp; B)</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
            <Crown className="h-3 w-3" />
            Super Admin Only
          </span>
        </CardTitle>
        <CardDescription className="text-xs text-slate-300">
          Eksklusif Super Admin ({user?.email}). Owner biasa tidak dapat melihat atau mengubah pengaturan Custom Domain. Anda dapat memasang domain untuk toko Anda maupun toko klien mana saja.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5 space-y-5 text-xs">
        {/* PILIH TARGET TOKO / KLIEN (MULTI-TENANT ADMIN CONTROL) */}
        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold text-indigo-950">
              <Building2 className="h-4 w-4 text-indigo-600" />
              <span>Pilih Toko Target ({tenants.length} Tenant Terdaftar)</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loadingTenants}
              onClick={loadTenants}
              className="h-7 px-2.5 text-[10.5px] font-bold bg-white gap-1"
            >
              {loadingTenants ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              <span>Refresh</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={tenantSearch}
                onChange={(e) => setTenantSearch(e.target.value)}
                placeholder="Cari nama toko / email / domain..."
                className="pl-8 h-9 text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-7">
              <select
                value={selectedUid}
                onChange={(e) => setSelectedUid(e.target.value)}
                className="w-full h-9 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {filteredTenants.length === 0 ? (
                  <option value={user?.uid || ""}>
                    {formData.shopName || "Toko Anda"} ({user?.email})
                  </option>
                ) : (
                  filteredTenants.map((t) => (
                    <option key={t.uid} value={t.uid}>
                      {t.shopName} {t.email ? `(${t.email})` : ""}
                      {t.customDomain
                        ? ` — 🌐 ${t.customDomain}${t.customDomainVerified ? " ✓" : " ⏳"}`
                        : ""}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {activeTargetTenant && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-0.5">
              <span>
                Target aktif: <strong className="text-slate-900">{activeTargetTenant.shopName}</strong>
              </span>
              {activeTargetTenant.storeCode && (
                <span className="font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[10px]">
                  Kode: {activeTargetTenant.storeCode}
                </span>
              )}
              {savedDomain && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isVerified
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {isVerified ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {isVerified ? `Terverifikasi: ${savedDomain}` : `Menunggu DNS: ${savedDomain}`}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Toggle White-Label Dashboard (khusus saat mengedit toko sendiri) */}
        {isEditingOwnStore && (
          <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer hover:bg-slate-100/60 transition-colors">
            <input
              type="checkbox"
              checked={Boolean(formData.whiteLabelMode)}
              onChange={(e) =>
                setFormData((prev: any) => ({
                  ...prev,
                  whiteLabelMode: e.target.checked,
                  hideWatermark: e.target.checked ? true : prev.hideWatermark,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded accent-indigo-600 cursor-pointer shrink-0"
            />
            <div className="space-y-0.5">
              <span className="font-extrabold text-slate-900 block">
                Aktifkan Mode White-Label di Dashboard Toko Ini
              </span>
              <span className="text-[11px] text-slate-600 leading-relaxed block">
                Menampilkan logo &amp; warna brand di Navbar atas serta menyembunyikan watermark/badge platform.
              </span>
            </div>
          </label>
        )}

        {/* MODEL A: MULTI-TENANT CUSTOM DOMAIN */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Model A — Hubungkan Domain Kustom untuk {activeTargetTenant?.shopName || "Toko Target"}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-7 space-y-1">
              <label className="font-bold text-slate-700 block">
                Nama Domain / Subdomain Klien
              </label>
              <Input
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="pos.namausaha.com atau kasir.kopikita.id"
                className="h-10 font-mono text-xs bg-white"
              />
            </div>

            <div className="md:col-span-5 space-y-1">
              <label className="font-bold text-slate-700 block">
                Halaman Depan Domain (<code className="font-mono">/</code>)
              </label>
              <select
                value={landingMode}
                onChange={(e) => setLandingMode(e.target.value === "menu" ? "menu" : "login")}
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="login">Portal Login Kasir &amp; Owner (Direkomendasikan)</option>
                <option value="menu">Langsung Buka Menu Digital Pelanggan</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={isSavingDomain || !domainInput.trim() || !targetUid}
              onClick={handleSaveDomain}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 h-9 rounded-xl"
            >
              {isSavingDomain ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              <span>{savedDomain ? "Perbarui Domain" : "Pasang Domain"}</span>
            </Button>

            {savedDomain && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isVerifyingDns}
                  onClick={handleVerifyDns}
                  className="border-blue-300 bg-blue-50/70 text-blue-800 hover:bg-blue-100 font-bold gap-1.5 h-9 rounded-xl"
                >
                  {isVerifyingDns ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Verifikasi DNS</span>
                </Button>

                {isVerified && (
                  <a
                    href={`https://${savedDomain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline px-2"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Buka https://{savedDomain}</span>
                  </a>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isRemovingDomain}
                  onClick={handleRemoveDomain}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold gap-1 h-9 rounded-xl ml-auto"
                >
                  {isRemovingDomain ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Lepas</span>
                </Button>
              </>
            )}
          </div>

          {dnsDiagnostics && (
            <div
              className={`rounded-xl border p-3 text-[11px] space-y-1 ${
                dnsDiagnostics.verified
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <p className="font-bold">{dnsDiagnostics.message}</p>
              {(dnsDiagnostics.detectedCnames?.length || dnsDiagnostics.detectedIps?.length) ? (
                <p className="font-mono text-[10px] opacity-80">
                  Terdeteksi:{" "}
                  {[
                    ...(dnsDiagnostics.detectedCnames || []).map((c) => `CNAME=${c}`),
                    ...(dnsDiagnostics.detectedIps || []).map((ip) => `A=${ip}`),
                  ].join(", ")}
                </p>
              ) : null}
            </div>
          )}

          {/* DNS Setup Guide Table */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
            <p className="font-bold text-slate-800 text-[11.5px]">
              Panduan Record DNS untuk Diberikan ke Klien:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="py-1.5 pr-3 font-bold">Type</th>
                    <th className="py-1.5 pr-3 font-bold">Host / Name</th>
                    <th className="py-1.5 pr-3 font-bold">Target / Value</th>
                    <th className="py-1.5 text-right font-bold">Salin</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-mono text-slate-900">
                    <td className="py-2 pr-3 font-black text-indigo-700">CNAME</td>
                    <td className="py-2 pr-3 font-bold">{dnsHostLabel}</td>
                    <td className="py-2 pr-3 font-bold text-emerald-700">{CNAME_TARGET_HOST}</td>
                    <td className="py-2 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => copyText(CNAME_TARGET_HOST, "Target CNAME")}
                        className="h-7 px-2 text-[10px] font-sans font-bold gap-1 bg-white"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Salin Target</span>
                      </Button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[10.5px] text-slate-500 leading-relaxed">
              💡 <strong>Aktivasi SSL &amp; Login Google:</strong> Daftarkan domain klien di <em>Firebase App Hosting → Custom Domains</em> (atau <em>Cloudflare for SaaS Custom Hostnames</em>) dan tambahkan ke <em>Firebase Auth → Authorized Domains</em> untuk tombol Login Google.
            </p>
          </div>
        </div>

        {/* DAFTAR DOMAIN AKTIF SELURUH TENANT */}
        {activeCustomDomainTenants.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
            <p className="font-extrabold text-slate-900 text-xs">
              Daftar Custom Domain Terdaftar ({activeCustomDomainTenants.length})
            </p>
            <div className="divide-y divide-slate-100">
              {activeCustomDomainTenants.map((t) => (
                <div
                  key={t.uid}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-slate-900">{t.customDomain}</span>
                    <span className="text-slate-500 ml-2">→ {t.shopName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        t.customDomainVerified
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {t.customDomainVerified ? "Aktif" : "Pending DNS"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedUid(t.uid)}
                      className="text-indigo-600 font-bold hover:underline cursor-pointer"
                    >
                      Kelola
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODEL B: DEDICATED SINGLE-TENANT ENV GENERATOR */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              <Server className="h-4 w-4 text-indigo-600" />
              <span>Model B — Export Konfigurasi Deploy Dedicated ({activeTargetTenant?.shopName || "Klien"})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowModelBPanel((v) => !v)}
                className="h-7 px-2.5 text-[10.5px] font-bold bg-white"
              >
                {showModelBPanel ? "Sembunyikan" : "Lihat Template .env"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => copyText(buildModelBEnvTemplate(), "Konfigurasi .env Model B")}
                className="h-7 px-2.5 text-[10.5px] font-bold bg-slate-900 hover:bg-slate-800 text-white gap-1"
              >
                <Copy className="h-3 w-3" />
                <span>Salin .env Model B</span>
              </Button>
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Salin variabel <code className="font-mono bg-white px-1 rounded border border-slate-200">NEXT_PUBLIC_WL_*</code> untuk menerbitkan instance Firebase &amp; App Hosting dedicated bagi klien Enterprise tanpa mengubah kode.
          </p>
          {showModelBPanel && (
            <pre className="rounded-xl bg-slate-950 text-emerald-300 p-3 text-[10.5px] font-mono overflow-x-auto leading-relaxed">
              {buildModelBEnvTemplate()}
            </pre>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
