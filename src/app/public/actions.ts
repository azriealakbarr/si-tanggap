"use server";

import { randomUUID } from "node:crypto";
import { CitizenReportInputSchema, type CitizenReportInput } from "@/lib/engine/types";

type SubmitReportResult =
  | { ok: true; receiptId: string; report: CitizenReportInput }
  | { ok: false; fieldErrors: Partial<Record<keyof CitizenReportInput, string>> };

/** Trust-boundary validation for citizen hoax / hoarding reports. */
export async function submitCitizenReport(raw: unknown): Promise<SubmitReportResult> {
  const parsed = CitizenReportInputSchema.safeParse(raw);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      fieldErrors: {
        type: flat.type?.[0],
        text: flat.text?.[0],
      },
    };
  }
  return {
    ok: true,
    receiptId: `RPT-${randomUUID().slice(0, 8).toUpperCase()}`,
    report: parsed.data,
  };
}
