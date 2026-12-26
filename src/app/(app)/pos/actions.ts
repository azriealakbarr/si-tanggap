"use server";

import { toFrameVerdict, type FrameVerdict } from "@/lib/engine/anpr-presets";
import { evaluateAnprFrame } from "@/lib/engine/pos";
import { AnprFrameInputSchema, type AnprFrameInput } from "@/lib/engine/types";
import { posLockMode } from "./lane";

type EvaluateFrameResult =
  | { ok: true; frame: AnprFrameInput; verdict: FrameVerdict }
  | { ok: false; error: string };

/** Evaluate an operator-composed ANPR frame against the active Edge-AI lock. */
export async function evaluateFrameAction(raw: unknown): Promise<EvaluateFrameResult> {
  const parsed = AnprFrameInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Frame rejected: input failed schema validation" };
  }
  const verdict = toFrameVerdict(evaluateAnprFrame(parsed.data, posLockMode()));
  return { ok: true, frame: parsed.data, verdict };
}
