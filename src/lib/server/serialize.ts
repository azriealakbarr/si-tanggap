type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * Converts engine values into plain API JSON: non-finite numbers become `null`
 * and sets become sorted arrays.
 */
export function toJson(value: unknown): Json {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (value instanceof Set) {
    return [...value].map(toJson).sort((a, b) => Number(a) - Number(b));
  }
  if (Array.isArray(value)) return value.map(toJson);
  if (typeof value === "object") {
    const out: { [key: string]: Json } = {};
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) out[key] = toJson(item);
    }
    return out;
  }
  return null;
}
