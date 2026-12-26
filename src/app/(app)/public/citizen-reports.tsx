"use client";

import { useState } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { CitizenReportInputSchema, type CitizenReportInput } from "@/lib/engine/types";

export interface ClarificationItem {
  id: string;
  claim: string;
  receivedAt: string;
  clarifiedAt: string;
  verdict: string;
}

const MAX_TEXT = 200;

const REPORT_TYPES = [
  { value: "hoax", button: "Report a hoax", field: "Message or link" },
  { value: "hoarding", button: "Report hoarding", field: "Place and what you saw" },
] as const satisfies readonly { value: CitizenReportInput["type"]; button: string; field: string }[];

/** Two sheets: official hoax clarifications, and the citizen report with its receipts. */
export function CitizenReports({
  clarifications,
  clarifyHours,
}: {
  clarifications: ClarificationItem[];
  clarifyHours: number;
}) {
  const { sim, commands, pending: inFlight } = useWorkspace();
  /** Null while the form is closed. */
  const [type, setType] = useState<CitizenReportInput["type"] | null>(null);
  const [text, setText] = useState("");
  const [textError, setTextError] = useState<string | null>(null);
  /** Receipt ids filed from this tab; status is read live from the shared ledger. */
  const [receipts, setReceipts] = useState<string[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const pending = inFlight === "report.submit";
  const submitted = receipts.flatMap((id) => sim.reports.filter((r) => r.id === id));
  const open = REPORT_TYPES.find((t) => t.value === type);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = CitizenReportInputSchema.safeParse({ type, text });
    if (!parsed.success) {
      setTextError("Describe the report in 1 to 200 characters");
      return;
    }
    setTextError(null);
    setServerError(null);
    const result = await commands.submitReport(parsed.data);
    if (result.ok) {
      setReceipts((prev) => [result.data.id, ...prev]);
      setText("");
      setType(null);
    } else if (result.status !== 403) {
      setServerError(`Report not delivered (${result.code}). Check your connection and resend.`);
    }
  }

  return (
    <>
      <section className="ws-sheet ws-sheet-pad" aria-labelledby="clarify-title">
        <h2 id="clarify-title" className="text-lg font-semibold">
          Official hoax clarifications
        </h2>
        {clarifications.length === 0 ? (
          <p className="mt-2 text-muted">None issued in this period.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {clarifications.map((c) => (
              <li key={c.id} className="py-3 first:pt-0">
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span className="tag bg-crisis-bg text-crisis-fg">FALSE</span>
                  <span className="font-mono">{c.id}</span>
                  Clarified {c.clarifiedAt}
                </p>
                <p className="mt-2 font-semibold">&ldquo;{c.claim}&rdquo;</p>
                <p className="mt-1">{c.verdict}</p>
                <p className="mt-1 text-sm text-muted">Reported {c.receivedAt}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ws-sheet ws-sheet-pad" aria-labelledby="report-title">
        <h2 id="report-title" className="text-lg font-semibold">
          Seen a hoax or hoarding?
        </h2>
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:flex">
          {REPORT_TYPES.map(({ value, button }) => (
            <button
              key={value}
              type="button"
              className={`btn-secondary whitespace-nowrap max-sm:px-2 ${type === value ? "bg-accent-soft! text-on-accent-soft!" : ""}`}
              aria-expanded={type === value}
              aria-controls="report-form"
              onClick={() => setType(type === value ? null : value)}
            >
              {button}
            </button>
          ))}
        </div>
        <div id="report-form">
          {open ? (
            <form className="mt-4 grid gap-3" onSubmit={(event) => void onSubmit(event)} noValidate>
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold">{open.field}</span>
                <textarea
                  className="ctl py-2"
                  rows={3}
                  value={text}
                  maxLength={MAX_TEXT}
                  onChange={(e) => setText(e.target.value)}
                  aria-invalid={textError ? true : undefined}
                  aria-describedby="report-text-hint"
                />
              </label>
              {serverError ? (
                <p className="text-sm font-medium text-crisis-fg" role="alert">
                  {serverError}
                </p>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <span id="report-text-hint" className={`text-sm ${textError ? "text-crisis-fg" : "text-muted"}`}>
                  {textError ?? `${text.trim().length} / ${MAX_TEXT} characters`}
                </span>
                <button type="submit" className="btn-primary" disabled={pending}>
                  {pending ? "Sending" : "Send report"}
                </button>
              </div>
            </form>
          ) : null}
        </div>
        {submitted.length > 0 ? (
          <ul className="mt-4 divide-y divide-line border-t border-line" aria-live="polite">
            {submitted.map((s) => (
              <li key={s.id} className="py-3">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm">{s.id}</span>
                  {s.clarifiedAt === null ? (
                    <span className="tag bg-watch-bg text-watch-fg">Under verification</span>
                  ) : (
                    <span className="tag bg-normal-bg text-normal-fg">Clarified</span>
                  )}
                </p>
                <p className="mt-1 break-words">
                  {s.type === "hoax" ? "Hoax" : "Hoarding"}: {s.text}
                </p>
                <p className="text-sm text-muted">Answer due within {clarifyHours} h</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </>
  );
}
