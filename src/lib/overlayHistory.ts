"use client";

/**
 * Global LIFO Overlay History Manager
 *
 * Menjamin tombol Back (Android / Browser) dan gesture Swipe-Back (iOS / Android)
 * menutup modal, drawer, bottom sheet, atau dropdown terlebih dahulu dan kembali
 * tepat ke halaman sebelum overlay dibuka — tanpa meninggalkan "ghost history"
 * dan tanpa mengganggu navigasi <Link> Next.js.
 */

interface OverlayEntry {
  id: string;
  url: string;
  onClose: () => void;
}

const OVERLAY_STATE_KEY = "__posOverlayId";

class OverlayHistoryManager {
  private stack: OverlayEntry[] = [];
  private listenerAttached = false;
  private ignorePopCount = 0;
  private pendingCleanupTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private recentlyClosedForSwap = false;

  private ensureListener() {
    if (typeof window === "undefined" || this.listenerAttached) return;
    window.addEventListener("popstate", this.handlePopState);
    this.listenerAttached = true;
  }

  private handlePopState = () => {
    if (this.ignorePopCount > 0) {
      this.ignorePopCount -= 1;
      return;
    }

    // Jika masih ada overlay terbuka di stack, tutup yang paling atas (LIFO)
    const top = this.stack.pop();
    if (!top) return;

    const timer = this.pendingCleanupTimers.get(top.id);
    if (timer) {
      clearTimeout(timer);
      this.pendingCleanupTimers.delete(top.id);
    }

    try {
      top.onClose();
    } catch (err) {
      console.warn("[OverlayHistory] onClose error:", err);
    }
  };

  /**
   * Daftarkan overlay yang baru terbuka ke browser history.
   */
  push(id: string, onClose: () => void) {
    if (typeof window === "undefined") return;
    this.ensureListener();

    // Hapus duplikat jika ID sama sudah ada
    const existingIdx = this.stack.findIndex((e) => e.id === id);
    if (existingIdx !== -1) {
      this.stack[existingIdx].onClose = onClose;
      return;
    }

    const currentUrl = window.location.pathname + window.location.search + window.location.hash;
    this.stack.push({ id, url: currentUrl, onClose });

    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};

    // Jika overlay sebelumnya baru saja ditutup dalam tick yang sama (misal Cart Sheet -> Checkout Modal),
    // gunakan replaceState agar tidak terjadi race condition history.back() + pushState()
    if (this.recentlyClosedForSwap && currentState[OVERLAY_STATE_KEY]) {
      this.recentlyClosedForSwap = false;
      // Batalkan semua timer cleanup history.back() yang tertunda
      this.pendingCleanupTimers.forEach((timer) => clearTimeout(timer));
      this.pendingCleanupTimers.clear();
      window.history.replaceState({ ...currentState, [OVERLAY_STATE_KEY]: id }, "");
      return;
    }

    window.history.pushState({ ...currentState, [OVERLAY_STATE_KEY]: id }, "");
  }

  /**
   * Hapus overlay dari stack saat ditutup secara programatik (klik X, Batal, Simpan, backdrop, atau pindah halaman).
   * @param skipHistoryBack Set true jika overlay ditutup karena navigasi ke halaman lain (<Link> / router.push).
   */
  remove(id: string, skipHistoryBack = false) {
    if (typeof window === "undefined") return;

    const idx = this.stack.findIndex((e) => e.id === id);
    if (idx === -1) {
      // Sudah ditutup via popstate (swipe back / tombol back), tidak perlu history.back() lagi
      return;
    }

    const [entry] = this.stack.splice(idx, 1);

    if (skipHistoryBack) return;

    this.recentlyClosedForSwap = true;

    // Tunda sebentar (60ms) agar:
    // 1. Jika ada modal berikutnya yang langsung dibuka (Cart Sheet -> Checkout), ia bisa replaceState tanpa race.
    // 2. Jika user mengklik <Link> di dalam drawer/modal, Next.js sudah mengganti URL sehingga kita tidak membatalkan navigasi!
    const timer = setTimeout(() => {
      this.pendingCleanupTimers.delete(id);
      this.recentlyClosedForSwap = false;

      if (typeof window === "undefined") return;
      const nowUrl = window.location.pathname + window.location.search + window.location.hash;
      const nowState = window.history.state as Record<string, unknown> | null;

      // Hanya mundurkan history jika masih di URL yang sama DAN state teratas masih milik overlay ini
      if (nowUrl === entry.url && nowState?.[OVERLAY_STATE_KEY] === id) {
        this.ignorePopCount += 1;
        window.history.back();
      }
    }, 60);

    this.pendingCleanupTimers.set(id, timer);
  }
}

export const overlayHistory = new OverlayHistoryManager();
