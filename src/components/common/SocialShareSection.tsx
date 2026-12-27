"use client";

import React, { useState } from "react";
import { Share2, Copy, Check, MessageCircle, Send, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function SocialShareSection() {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);

  const baseShareUrl = "https://umkm.omnifit.cloud/?share=wa";
  const promoText = `*POS UMKM Pro - Aplikasi Kasir Online & HPP Resep Multi-Industri*

Kelola usaha Anda lebih praktis dari HP & PC:
- Mesin Kasir POS & Cetak Struk Bluetooth
- Kalkulator HPP Otomatis (111+ Resep UMKM)
- 6 Modul Industri (Resto, Coffee Shop, Retail, Salon, Laundry)
- Buku Kasbon & Piutang Pelanggan
- QRIS Dinamis & Mode Offline Auto-Sync

*Coba Gratis Trial 30 Hari Penuh Tanpa Syarat!*
Klik tautan: ${baseShareUrl}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(baseShareUrl);
    setCopiedLink(true);
    toast.success("Tautan share berhasil disalin.");
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyPromo = () => {
    navigator.clipboard.writeText(promoText);
    setCopiedPromo(true);
    toast.success("Teks pesan promosi WhatsApp berhasil disalin.");
    setTimeout(() => setCopiedPromo(false), 2500);
  };

  const shareTargets = [
    {
      name: "WhatsApp",
      icon: <MessageCircle className="h-4 w-4" />,
      color: "bg-[#25D366] hover:bg-[#20bd5a] text-white",
      url: `https://api.whatsapp.com/send?text=${encodeURIComponent(promoText)}`,
    },
    {
      name: "Telegram",
      icon: <Send className="h-4 w-4" />,
      color: "bg-[#229ED9] hover:bg-[#1e8cc0] text-white",
      url: `https://t.me/share/url?url=${encodeURIComponent("https://umkm.omnifit.cloud/?share=tg")}&text=${encodeURIComponent("POS UMKM Pro - Aplikasi Kasir Online & Manajemen Usaha Modern")}`,
    },
    {
      name: "Facebook",
      icon: (
        <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
      color: "bg-[#1877F2] hover:bg-[#1465d2] text-white",
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://umkm.omnifit.cloud/?share=fb")}`,
    },
    {
      name: "LinkedIn",
      icon: (
        <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
          <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
        </svg>
      ),
      color: "bg-[#0A66C2] hover:bg-[#08529c] text-white",
      url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent("https://umkm.omnifit.cloud/?share=li")}`,
    },
  ];

  return (
    <section id="share" className="py-16 sm:py-20 bg-white border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1.5">
            <Share2 className="h-3.5 w-3.5" />
            <span>Bagikan ke Rekan Bisnis</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            Rekomendasikan POS UMKM Pro ke jaringan usaha Anda.
          </h2>
          <p className="text-sm text-slate-600">
            Preview kartu tautan muncul otomatis saat dibagikan ke WhatsApp, Telegram, Facebook, dan LinkedIn.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* OpenGraph Preview Card */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Globe className="h-3.5 w-3.5 text-emerald-700" />
                Preview Kartu Tautan
              </span>
              <span className="font-mono text-[11px] text-slate-400">1200 × 630</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="relative aspect-[1200/630] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/og-image.png"
                  alt="POS UMKM Pro OpenGraph Banner Preview"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-4 sm:p-5 space-y-1.5">
                <span className="text-xs font-mono text-emerald-700 font-medium block">
                  umkm.omnifit.cloud
                </span>
                <h3 className="text-base font-semibold text-slate-950 leading-snug">
                  POS UMKM Pro — Aplikasi Kasir Online & Manajemen Usaha Multi-Industri
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  Aplikasi kasir modern & kalkulator HPP untuk UMKM: Resto, Kedai Kopi, Retail, Salon, dan Laundry. Trial 30 hari penuh.
                </p>
              </div>
            </div>
          </div>

          {/* 1-Click Share & Copy Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {shareTargets.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`touch-press flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg font-semibold text-xs transition-opacity hover:opacity-95 ${item.color}`}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </a>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#FAFAF8] p-4 space-y-2.5">
              <label className="text-xs font-semibold text-slate-700 block">
                Tautan Resmi
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={baseShareUrl}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700 select-all focus:outline-none focus:border-emerald-600"
                />
                <Button
                  type="button"
                  onClick={handleCopyLink}
                  size="sm"
                  className="h-9 px-3 shrink-0 gap-1"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? "Tersalin" : "Salin"}</span>
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#FAFAF8] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  Pesan Broadcast WhatsApp
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPromo}
                  className="h-8 bg-white gap-1 text-xs"
                >
                  {copiedPromo ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPromo ? "Tersalin" : "Salin Teks"}</span>
                </Button>
              </div>
              <p className="text-xs text-slate-600 line-clamp-3 bg-white p-2.5 rounded-lg border border-slate-200 font-mono">
                {promoText}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
