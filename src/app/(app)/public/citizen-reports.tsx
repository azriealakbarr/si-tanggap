"use client";

import { useState, useTransition } from "react";
import { FileCheck2, Send } from "lucide-react";
import { CitizenReportInputSchema, type CitizenReportInput } from "@/lib/engine/types";
import { submitCitizenReport } from "./actions";

export interface ClarificationItem {
  id: string;
  claim: string;
  receivedAt: string;
  clarifiedAt: string;
  verdict: string;
}

interface SubmittedReport {
  receiptId: string;
  report: CitizenReportInput;
}

const MAX_TEXT = 200;

type FieldErrors = Partial<Record<keyof CitizenReportInput, string>>;

export function CitizenReports({
  clarifications,
  clarifyHours,
}: {
  clarifications: ClarificationItem[];
  clarifyHours: number;
}) {
  const [type, setType] = useState<CitizenReportInput["type"]>("hoax");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState<SubmittedReport[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const parsed = CitizenReportInputSchema.safeParse({ type, text });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({
        type: flat.type?.[0],
        text: flat.text?.[0] ? "Describe the report in 1 to 200 characters" : undefined,
      });
      return;
    }
    setErrors({});
    setServerError(null);
    startTransition(async () => {
      try {
        const result = await submitCitizenReport(parsed.data);
        if (result.ok) {
          setSubmitted((prev) => [{ receiptId: result.receiptId, report: result.report }, ...prev]);
          setText("");
        } else {
          setErrors(result.fieldErrors);
        }
      } catch {
        setServerError("Report not delivered. Check your connection and resend.");
      }
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="ws-sheet" aria-labelledby="report-title">
        <h2 id="report-title" className="ws-sheet-title">
          Report Hoax or Hoarding
        </h2>
        <form className="mt-3 grid gap-3" onSubmit={onSubmit} noValidate>
          <fieldset>
            <legend className="text-xs font-medium text-[var(--text-muted)]">Report type</legend>
            <div className="seg mt-1">
              {(
                [
                  ["hoax", "Hoax message"],
                  ["hoarding", "Hoarding / jerrycan resale"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="seg-btn"
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {errors.type ? (
              <p className="mt-1 text-sm text-[var(--status-crisis-fg)]">{errors.type}</p>
            ) : null}
          </fieldset>
          <label className="grid gap-1">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {type === "hoax" ? "Message content or link" : "Location and description"}
            </span>
            <textarea
              className="ctl py-2"
              rows={4}
              value={text}
              maxLength={MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={errors.text ? true : undefined}
              aria-describedby="report-text-hint"
            />
            <span
              id="report-text-hint"
              className={`text-xs ${errors.text ? "text-[var(--status-crisis-fg)]" : "text-[var(--text-muted)]"}`}
            >
              {errors.text ?? `${text.trim().length} / ${MAX_TEXT} characters`}
            </span>
          </label>
          {serverError ? (
            <p className="text-sm font-medium text-[var(--status-crisis-fg)]" role="alert">
              {serverError}
            </p>
          ) : null}
          <div>
            <button type="submit" className="btn-primary inline-flex items-center gap-2" disabled={pending}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {pending ? "Sending" : "Submit Report"}
            </button>
          </div>
        </form>

        {submitted.length > 0 ? (
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]" aria-live="polite">
            {submitted.map((s) => (
              <li key={s.receiptId} className="py-2 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs">{s.receiptId}</span>
                  <span className="rounded-full bg-[var(--status-watch-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-watch-fg)]">
                    Under verification
                  </span>
                </p>
                <p className="mt-1 text-[var(--text-muted)]">
                  {s.report.type === "hoax" ? "Hoax" : "Hoarding"}: {s.report.text}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Clarification target: within {clarifyHours}h
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="ws-sheet" aria-labelledby="clarify-title">
        <h2 id="clarify-title" className="ws-sheet-title inline-flex items-center gap-2">
          <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          Official Hoax Clarifications
        </h2>
        {clarifications.length === 0 ? (
          <p className="mt-3 rounded-[10px] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-muted)]">
            No hoax clarifications issued in this period.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
            {clarifications.map((c) => (
              <li key={c.id} className="py-3">
                <p className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-[var(--status-crisis-bg)] px-2 py-0.5 font-semibold text-[var(--status-crisis-fg)]">
                    FALSE
                  </span>
                  <span className="font-mono">{c.id}</span>
                  <span className="text-[var(--text-muted)]">Clarified {c.clarifiedAt}</span>
                </p>
                <p className="mt-2 text-sm">&ldquo;{c.claim}&rdquo;</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{c.verdict}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">Reported {c.receivedAt}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
