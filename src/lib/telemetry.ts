/**
 * Client-side structured error reporter (non-blocking).
 * Mengirim ringkasan error runtime ke `/api/telemetry/error` agar tercatat di Cloud Logging & Firestore.
 */
export function reportClientError(
  error: Error & { digest?: string },
  source: "global-error" | "app-error" | "runtime" = "runtime"
): void {
  if (typeof window === "undefined") return;
  try {
    const payload = {
      source,
      message: String(error?.message || "Unknown runtime error").slice(0, 500),
      digest: error?.digest ? String(error.digest).slice(0, 120) : "",
      pathname: window.location.pathname.slice(0, 200),
      userAgent: navigator.userAgent.slice(0, 250),
      timestamp: new Date().toISOString(),
    };
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/telemetry/error", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/telemetry/error", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Telemetry tidak boleh menimbulkan error sekunder
  }
}
