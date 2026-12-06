"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { ConfirmDialog, ConfirmVariant } from "@/components/shared/feedback/ConfirmDialog";

export interface ConfirmOptions {
  title: string;
  description: string;
  variant?: ConfirmVariant;
  confirmText?: string;
  cancelText?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Provider global untuk menggantikan window.confirm() bawaan browser
 * dengan dialog konfirmasi modern yang mendukung Back / Swipe-Back & ESC.
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions>({
    title: "Konfirmasi",
    description: "Apakah Anda yakin ingin melanjutkan?",
    variant: "danger",
    confirmText: "Ya, Lanjutkan",
    cancelText: "Batal",
  });

  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    // Jika ada konfirmasi sebelumnya yang belum selesai, tutup sebagai false
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    setOptions({
      variant: "danger",
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      ...opts,
    });
    setOpen(true);

    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleClose = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      setOpen(false);
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
    }
  }, []);

  const handleConfirm = useCallback(() => {
    setOpen(false);
    if (resolverRef.current) {
      resolverRef.current(true);
      resolverRef.current = null;
    }
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        isOpen={open}
        onOpenChange={handleClose}
        title={options.title}
        description={options.description}
        variant={options.variant}
        confirmText={options.confirmText}
        cancelText={options.cancelText}
        onConfirm={handleConfirm}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    // Fallback aman jika pernah dipanggil di luar provider
    return async (opts) =>
      typeof window !== "undefined" ? window.confirm(opts.description) : false;
  }
  return ctx;
}
