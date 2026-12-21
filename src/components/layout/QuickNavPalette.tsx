"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { INDUSTRY_NAV_CONFIG, NAV_ITEM_REGISTRY } from "@/lib/industryConfig";
import { Search, KeyRound, Users, Printer, QrCode, BookOpen, CornerDownLeft, X } from "lucide-react";

interface QuickNavPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface QuickActionItem {
  href: string;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
}

export function QuickNavPalette({ open, onOpenChange }: QuickNavPaletteProps) {
  const router = useRouter();
  const { activeRole, activeIndustry } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Shortcut Ctrl+K / Cmd+K global
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const items = useMemo<QuickActionItem[]>(() => {
    const role = activeRole || "owner";
    const sections = INDUSTRY_NAV_CONFIG[activeIndustry] || INDUSTRY_NAV_CONFIG.universal;
    const navItems: QuickActionItem[] = sections.flatMap((sec) =>
      sec.items
        .map((key) => NAV_ITEM_REGISTRY[key])
        .filter((item) => item && item.roles.includes(role))
        .map((item) => ({
          href: item.href,
          label: item.title,
          group: sec.section,
          icon: item.icon,
          keywords: item.keywords || [],
        }))
    );

    const shortcuts: QuickActionItem[] = [];
    if (role === "owner") {
      shortcuts.push(
        { href: "/settings?tab=staff", label: "Staf & PIN Kasir", group: "Pintasan", icon: Users, keywords: ["kasir", "pin", "kode toko"] },
        { href: "/settings?tab=security", label: "Keamanan Akun & Auto-Lock", group: "Pintasan", icon: KeyRound, keywords: ["sandi", "password", "google", "kunci"] },
        { href: "/settings?tab=receipt_qr", label: "Struk & Printer", group: "Pintasan", icon: Printer, keywords: ["thermal", "bluetooth"] },
        { href: "/settings?tab=payment", label: "QRIS & Rekening", group: "Pintasan", icon: QrCode, keywords: ["bayar", "bank"] }
      );
    }
    shortcuts.push({
      href: "/docs",
      label: "Panduan",
      group: "Pintasan",
      icon: BookOpen,
      keywords: ["bantuan", "manual", "docs"],
    });

    return [...navItems, ...shortcuts];
  }, [activeRole, activeIndustry]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q) ||
        it.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  if (!open) return null;

  const handleSelect = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-3 animate-in fade-in duration-150">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-slate-100">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && filtered[selectedIdx]) {
                e.preventDefault();
                handleSelect(filtered[selectedIdx].href);
              }
            }}
            placeholder="Cari menu... (Kasir, Produk, Laporan, PIN)"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Tutup pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">Menu tidak ditemukan.</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={`${item.href}-${item.label}`}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => handleSelect(item.href)}
                  className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50 text-emerald-900 font-bold"
                      : "text-slate-700 hover:bg-slate-50 font-medium"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? "text-emerald-600" : "text-slate-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-slate-400">{item.group}</span>
                    {isSelected && <CornerDownLeft className="h-3 w-3 text-emerald-600" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
