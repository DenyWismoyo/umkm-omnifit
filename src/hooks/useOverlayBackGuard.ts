"use client";

import { useEffect, useId, useRef } from "react";
import { overlayHistory } from "@/lib/overlayHistory";

interface UseOverlayBackGuardOptions {
  /** Kunci scroll body saat overlay terbuka (cocok untuk drawer / custom bottom sheet) */
  lockBodyScroll?: boolean;
  /** Tutup otomatis saat tombol Escape ditekan */
  closeOnEscape?: boolean;
}

/**
 * Hook standar untuk mengintegrasikan overlay (Modal, Drawer, Bottom Sheet, Dropdown)
 * dengan tombol Back & gesture Swipe-Back di mobile/desktop.
 */
export function useOverlayBackGuard(
  isOpen: boolean,
  onClose: () => void,
  options: UseOverlayBackGuardOptions = {}
) {
  const { lockBodyScroll = false, closeOnEscape = false } = options;
  const reactId = useId();
  const overlayId = `ov_${reactId}`;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Sinkronisasi dengan Browser History (Back / Swipe-Back)
  useEffect(() => {
    if (!isOpen) return;

    overlayHistory.push(overlayId, () => {
      onCloseRef.current();
    });

    return () => {
      overlayHistory.remove(overlayId);
    };
  }, [isOpen, overlayId]);

  // Opsional: Kunci body scroll agar tidak terjadi scroll-bleed di belakang drawer/sheet
  useEffect(() => {
    if (!isOpen || !lockBodyScroll || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, lockBodyScroll]);

  // Opsional: Tutup via tombol Escape (untuk custom overlay non-Radix)
  useEffect(() => {
    if (!isOpen || !closeOnEscape || typeof window === "undefined") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeOnEscape]);
}
