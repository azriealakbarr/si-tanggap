import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../globals.css"), "utf8");

function tokenBlock(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Missing ${selector} block`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/--([a-z-]+):\s*(#[0-9A-Fa-f]{6});/g)) {
    const [, name, hex] = match;
    if (name && hex) tokens[name] = hex;
  }
  return tokens;
}

function luminance(hex: string): number {
  const channel = (offset: number): number => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** [foreground, background, minimum ratio]: 4.5 for text, 3.0 for UI graphics. */
const PAIRS: [string, string, number][] = [
  ["text-primary", "bg-canvas", 4.5],
  ["text-primary", "bg-surface", 4.5],
  ["text-primary", "bg-subtle", 4.5],
  ["text-muted", "bg-canvas", 4.5],
  ["text-muted", "bg-surface", 4.5],
  ["text-muted", "bg-subtle", 4.5],
  ["accent-primary", "bg-canvas", 4.5],
  ["accent-primary", "bg-surface", 4.5],
  ["accent-hover", "bg-surface", 4.5],
  ["accent-on-primary", "accent-primary", 4.5],
  ["accent-on-primary", "accent-hover", 4.5],
  ["accent-on-soft", "accent-soft", 4.5],
  ["status-normal-fg", "status-normal-bg", 4.5],
  ["status-watch-fg", "status-watch-bg", 4.5],
  ["status-crisis-fg", "status-crisis-bg", 4.5],
  // Coloured copies of the circular keep dark ink in both modes.
  ...["ply-pertamina", "ply-pumps", "ply-citizens"].flatMap((ply): [string, string, number][] => [
    ["ply-ink", ply, 7],
    ["ply-muted", ply, 4.5],
    ["ply-accent", ply, 4.5],
    ["ply-crisis", ply, 4.5],
    ["ply-normal", ply, 4.5],
  ]),
  ["status-crisis-fg", "bg-surface", 4.5],
  ["status-watch-fg", "bg-surface", 4.5],
  ["status-normal-fg", "bg-surface", 4.5],
  ["border-strong", "bg-surface", 3],
  ["border-strong", "bg-canvas", 3],
  ["focus-ring", "bg-canvas", 3],
  ["focus-ring", "bg-surface", 3],
];

describe.each([":root", ".dark"])("WCAG AA token contrast (%s)", (selector) => {
  const tokens = tokenBlock(selector);

  it.each(PAIRS)("%s on %s >= %d:1", (fg, bg, min) => {
    const fgHex = tokens[fg];
    const bgHex = tokens[bg];
    expect(fgHex, `--${fg}`).toBeDefined();
    expect(bgHex, `--${bg}`).toBeDefined();
    expect(contrast(fgHex ?? "", bgHex ?? "")).toBeGreaterThanOrEqual(min);
  });
});
