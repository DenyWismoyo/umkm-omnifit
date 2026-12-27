/* -------------------------------------------------------------
 * HELPER: SANITIZE OBJECT TO STRIP UNDEFINED VALUES
 * ------------------------------------------------------------- */
export function sanitizeForFirestore<T extends Record<string, any>>(obj: T): T {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        result[key] = sanitizeForFirestore(value);
      } else if (Array.isArray(value)) {
        result[key] = value.map((item) =>
          typeof item === "object" && item !== null ? sanitizeForFirestore(item) : item
        );
      } else {
        result[key] = value;
      }
    }
  }
  return result as T;
}

