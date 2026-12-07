"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { auth } from "@/lib/firebase";
import {
  CNAME_TARGET_HOST,
  isValidCustomDomain,
  normalizeHostname,
} from "@/lib/whitelabelConfig";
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
  Sparkles,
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
  // Handle second-level Indonesian/UK TLDs like .co.id, .or.id, .my.id, .biz.id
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

  const savedDomain = normalizeHostname(shopProfile?.customDomain || "");
  const isVerified = Boolean(shopProfile?.customDomainVerified);
  const activePreviewDomain = normalizeHostname(domainInput || savedDomain);
  const dnsHostLabel = activePreviewDomain ? extractDnsHostLabel(activePreviewDomain) : "pos";

  const getBearerHeader = async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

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
          customDomain: clean,
          landingMode,
          shopName: formData.shopName,
          tagline: formData.tagline,
          logoUrl: formData.logoUrl,
          bannerUrl: formData.bannerUrl,
          brandColorPrimary: formData.brandColorPrimary,
          brandColorSecondary: formData.brandColorSecondary,
          hideWatermark: formData.hideWatermark,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal menyimpan custom domain.");
      }
      setDomainInput(clean);
      setFormData((prev: any) => ({ ...prev, whiteLabelMode: true }));
      await onRefreshProfile();
      toast.success(
        `Domain "${clean}" berhasil didaftarkan! Pasang DNS CNAME lalu klik Verifikasi DNS.`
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
      await onRefreshProfile();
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
      const res = await fetch("/api/domains/manage", {
        method: "DELETE",
        headers: authHeaders,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal melepas domain.");
      }
      setDomainInput("");
      setDnsDiagnostics(null);
      await onRefreshProfile();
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
    const appName = formData.shopName || "Nama Usaha Anda";
    const domainUrl = activePreviewDomain
      ? `https://${activePreviewDomain}`
      : "https://pos.namausaha.com";
    return [
      `NEXT_PUBLIC_WL_MODE=dedicated`,
      `NEXT_PUBLIC_WL_APP_NAME="${appName}"`,
      `NEXT_PUBLIC_WL_SHORT_NAME="${appName.slice(0, 14)}"`,
      `NEXT_PUBLIC_WL_COMPANY_NAME="${appName}"`,
      `NEXT_PUBLIC_WL_TAGLINE="${formData.tagline || "Sistem Kasir & Manajemen Outlet Resmi"}"`,
      `NEXT_PUBLIC_WL_APP_URL="${domainUrl}"`,
      `NEXT_PUBLIC_WL_PRIMARY_COLOR="${formData.brandColorPrimary || "#059669"}"`,
      `NEXT_PUBLIC_WL_SECONDARY_COLOR="${formData.brandColorSecondary || "#10b981"}"`,
      formData.logoUrl ? `NEXT_PUBLIC_WL_LOGO_URL="${formData.logoUrl}"` : `# NEXT_PUBLIC_WL_LOGO_URL=`,
      formData.logoUrl ? `NEXT_PUBLIC_WL_FAVICON_URL="${formData.logoUrl}"` : `# NEXT_PUBLIC_WL_FAVICON_URL=`,
      `NEXT_PUBLIC_WL_HIDE_PLATFORM_BRANDING=true`,
      `NEXT_PUBLIC_WL_LANDING_MODE=${landingMode}`,
      shopProfile?.storeCode
        ? `NEXT_PUBLIC_WL_DEFAULT_STORE_CODE=${shopProfile.storeCode}`
        : `# NEXT_PUBLIC_WL_DEFAULT_STORE_CODE=`,
    ].join("\n");
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
      <CardHeader className="pb-3.5 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white">
        <CardTitle className="text-sm sm:text-base flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-black">
            <Globe className="h-4 w-4 text-emerald-400" />
            <span>Custom Domain &amp; White-Label Penuh (Model A &amp; B)</span>
          </div>
          {savedDomain ? (
            isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 px-2.5 py-0.5 text-[10.5px] font-bold">
                <CheckCircle2 className="h-3 w-3" />
                Aktif: {savedDomain}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 px-2.5 py-0.5 text-[10.5px] font-bold">
                <Clock className="h-3 w-3" />
                Menunggu DNS: {savedDomain}
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 text-slate-200 px-2.5 py-0.5 text-[10.5px] font-bold">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Siap Pakai Domain Sendiri
            </span>
          )}
        </CardTitle>
        <CardDescription className="text-xs text-slate-300">
          Gunakan domain milik usaha Anda sendiri (mis. <code className="text-emerald-300">pos.namausaha.com</code>) untuk halaman Login, Dashboard, Menu QR, Tracking Laundry, hingga ikon aplikasi PWA di HP.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5 space-y-5 text-xs">
        {/* Toggle White-Label Dashboard */}
        <label className="flex items-start gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 cursor-pointer hover:bg-indigo-50/70 transition-colors">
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
              Aktifkan Mode White-Label di Seluruh Dashboard
            </span>
            <span className="text-[11px] text-slate-600 leading-relaxed block">
              Menampilkan logo &amp; warna brand usaha Anda di Navbar atas, menerapkan tema warna brand, dan menyembunyikan watermark/badge platform di struk, menu QR, dan layar kasir.
            </span>
          </div>
        </label>

        {/* MODEL A: MULTI-TENANT CUSTOM DOMAIN */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Model A — Hubungkan Domain Kustom (Multi-Tenant Otomatis)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-7 space-y-1">
              <label className="font-bold text-slate-700 block">
                Nama Domain / Subdomain Usaha Anda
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
                Halaman Depan saat Domain Dibuka (<code className="font-mono">/</code>)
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
              disabled={isSavingDomain || !domainInput.trim()}
              onClick={handleSaveDomain}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 h-9 rounded-xl"
            >
              {isSavingDomain ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              <span>{savedDomain ? "Perbarui Domain" : "Daftarkan Domain"}</span>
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
                  <span>Verifikasi DNS Sekarang</span>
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
              Panduan Pengaturan DNS (Cloudflare / Niagahoster / Rumahweb / Namecheap):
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
              💡 <strong>Catatan Aktivasi SSL &amp; Login Google:</strong> Setelah DNS CNAME diarahkan, daftarkan domain di <em>Firebase App Hosting → Custom Domains</em> (atau <em>Cloudflare for SaaS Custom Hostnames</em> untuk 100+ domain otomatis). Untuk tombol Login Google di domain baru, tambahkan pula domain pada <em>Firebase Auth → Authorized Domains</em> (Login Kasir via PIN langsung berjalan tanpa perlu daftar OAuth).
            </p>
          </div>
        </div>

        {/* MODEL B: DEDICATED SINGLE-TENANT ENV GENERATOR */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-slate-900">
              <Server className="h-4 w-4 text-indigo-600" />
              <span>Model B — Export Konfigurasi Deploy Dedicated (Enterprise)</span>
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
            Untuk klien korporat yang membutuhkan server &amp; database Firebase terpisah 100% tanpa mengubah kode: salin variabel <code className="font-mono bg-white px-1 rounded border border-slate-200">NEXT_PUBLIC_WL_*</code> di atas lalu tempel pada environment project Firebase App Hosting milik klien (lihat juga <code className="font-mono">.env.whitelabel.example</code>).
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
