/**
 * Lossless codec for engine state, shared by server persistence, the
 * `GET /api/v1/state?encoding=tagged` transport, and the offline mock store.
 * JSON cannot represent `Infinity` (EWS ratio `R` with no consumption) or
 * `Set` (`everEmpty`), so both are tagged.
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
