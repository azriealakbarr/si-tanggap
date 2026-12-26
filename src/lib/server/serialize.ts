/**
 * Lossless persistence codec for engine state. JSON cannot represent `Infinity`
 * (EWS ratio `R` with no consumption) or `Set` (`everEmpty`), so both are tagged.
 * Tags are objects, so user supplied strings can never be mistaken for them.
 */
export function encodeState(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) return { $num: String(item) };
    if (item instanceof Set) return { $set: [...item] };
    return item;
  });
}

function isTag(item: unknown, tag: "$num" | "$set"): item is Record<string, unknown> {
  return (
    typeof item === "object" &&
    item !== null &&
    !Array.isArray(item) &&
    Object.keys(item).length === 1 &&
    tag in item
  );
}

export function decodeState(text: string): unknown {
  return JSON.parse(text, (_key, item: unknown) => {
    if (isTag(item, "$num") && typeof item.$num === "string") return Number(item.$num);
    if (isTag(item, "$set") && Array.isArray(item.$set)) return new Set(item.$set);
    return item;
  });
}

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
