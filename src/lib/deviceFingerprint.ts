"use client";

/**
 * Client-Side Device Identity & Hardware Fingerprint Engine
 *
 * Menggabungkan 2 lapisan identifikasi perangkat:
 * 1. Triple Sticky Install ID: disimpan di localStorage + IndexedDB (self-healing)
 *    dan disinkronkan dengan HttpOnly Cookie `__pos_did` dari server.
 * 2. Hardware & Rendering Fingerprint (SHA-256): WebGL GPU vendor/renderer,
 *    Canvas 2D signature, AudioContext sampleRate, CPU cores, memory, screen & timezone.
 *    Tetap stabil meskipun user logout, hapus cache/cookies, atau memakai Incognito.
 */

const LS_KEY = "pos_umkm_did_v1";
const IDB_NAME = "pos_umkm_device_vault_v1";
const IDB_STORE = "kv";
const IDB_KEY = "install_id";

export interface DeviceIdentityPayload {
  installId: string;
  deviceHash: string;
  deviceLabel: string;
}

let cachedIdentityPromise: Promise<DeviceIdentityPayload> | null = null;

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "did-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 14);
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic FNV-1a fallback untuk environment non-HTTPS lokal
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

function readFromIdb(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, "readonly");
          const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
          getReq.onsuccess = () => {
            resolve(typeof getReq.result === "string" ? getReq.result : null);
            db.close();
          };
          getReq.onerror = () => {
            resolve(null);
            db.close();
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeToIdb(val: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve();
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(val, IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Self-healing sticky install ID across localStorage + IndexedDB
 */
export async function getOrCreateInstallId(): Promise<string> {
  if (typeof window === "undefined") return "";
  let lsId: string | null = null;
  try {
    lsId = localStorage.getItem(LS_KEY);
  } catch {
    lsId = null;
  }
  const idbId = await readFromIdb();

  const resolved = lsId || idbId || generateUuid();
  await persistInstallId(resolved);
  return resolved;
}

export async function persistInstallId(id: string): Promise<void> {
  if (typeof window === "undefined" || !id) return;
  try {
    localStorage.setItem(LS_KEY, id);
  } catch {
    // ignore private browsing quota error
  }
  await writeToIdb(id);
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-canvas";
    ctx.textBaseline = "top";
    ctx.font = "14px 'Arial', sans-serif";
    ctx.fillStyle = "#f60";
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = "#069";
    ctx.fillText("POS-UMKM-PRO-ID#2026", 2, 15);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
    ctx.fillText("POS-UMKM-PRO-ID#2026", 4, 17);
    ctx.beginPath();
    ctx.arc(50, 35, 14, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();
    return canvas.toDataURL().slice(-96);
  } catch {
    return "canvas-err";
  }
}

function getWebGLSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return "no-webgl";
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const vendor = dbg
      ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || "")
      : String(gl.getParameter(gl.VENDOR) || "");
    const renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")
      : String(gl.getParameter(gl.RENDERER) || "");
    const maxTex = String(gl.getParameter(gl.MAX_TEXTURE_SIZE) || "");
    return `${vendor}|${renderer}|${maxTex}`;
  } catch {
    return "webgl-err";
  }
}

function getAudioSignature(): string {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return "no-audio";
    const ctx = new AudioCtx();
    const sig = `${ctx.sampleRate}|${ctx.destination.maxChannelCount}`;
    ctx.close().catch(() => {});
    return sig;
  } catch {
    return "audio-err";
  }
}

function buildDeviceLabel(): string {
  if (typeof navigator === "undefined" || typeof screen === "undefined") return "Unknown";
  const ua = navigator.userAgent || "";
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Windows/i.test(ua)
    ? "Windows"
    : /Mac OS X/i.test(ua)
    ? "macOS"
    : /Linux/i.test(ua)
    ? "Linux"
    : "OS";
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
    ? "Chrome"
    : /Safari\//i.test(ua) && !/Chrome/i.test(ua)
    ? "Safari"
    : /Firefox\//i.test(ua)
    ? "Firefox"
    : "Browser";
  const w = Math.min(screen.width || 0, screen.height || 0);
  const h = Math.max(screen.width || 0, screen.height || 0);
  return `${os} • ${browser} • ${w}x${h}`;
}

export async function getDeviceIdentity(): Promise<DeviceIdentityPayload> {
  if (typeof window === "undefined") {
    return { installId: "", deviceHash: "", deviceLabel: "Server" };
  }

  if (cachedIdentityPromise) return cachedIdentityPromise;

  cachedIdentityPromise = (async () => {
    const installId = await getOrCreateInstallId();
    const nav = navigator as Navigator & { deviceMemory?: number };
    const screenMin = Math.min(screen.width || 0, screen.height || 0);
    const screenMax = Math.max(screen.width || 0, screen.height || 0);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";

    const rawSignals = [
      `scr:${screenMin}x${screenMax}x${screen.colorDepth || 0}`,
      `dpr:${Math.round((window.devicePixelRatio || 1) * 100)}`,
      `cpu:${nav.hardwareConcurrency || 0}`,
      `mem:${nav.deviceMemory || 0}`,
      `touch:${nav.maxTouchPoints || 0}`,
      `plat:${nav.platform || ""}`,
      `tz:${tz}`,
      `lang:${(nav.language || "").toLowerCase()}`,
      `gl:${getWebGLSignature()}`,
      `cv:${getCanvasSignature()}`,
      `au:${getAudioSignature()}`,
    ].join("||");

    const deviceHash = await sha256Hex(rawSignals);
    const deviceLabel = buildDeviceLabel();
    return { installId, deviceHash, deviceLabel };
  })();

  return cachedIdentityPromise;
}
