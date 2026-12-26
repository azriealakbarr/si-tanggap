import Link from "next/link";
import { Camera, FileCheck2, Radio } from "lucide-react";

const LAYERS = [
  {
    tier: "Layer 1",
    title: "Trigger Warning System",
    Icon: Radio,
    formula: "R = Th / T_ETA",
    reads: "ATG tank level, POS sales rate and tanker GPS, every 15 minutes",
    emits: "NORMAL, WATCH or CRISIS tier with a 6h or 24h SLA clock",
    href: "/pemda",
    cta: "Regency Command Desk",
  },
  {
    tier: "Layer 2",
    title: "Edge-AI ANPR Lock",
    Icon: Camera,
    formula: "5L · 20L · 60L per plate per day",
    reads: "Infrared ANPR (YOLO + OCR) with offline-first Redis and MQTT sync",
    emits: "Jerrycan and modified-tank blocks, SHA-256 plate tokens under UU PDP",
    href: "/pos",
    cta: "Edge-AI ANPR Gatekeeper",
  },
  {
    tier: "Layer 3",
    title: "SLA & Public Portal",
    Icon: FileCheck2,
    formula: "SLA < 24h · 480 kL/day reserve",
    reads: "Pemda circulars and Pertamina bridging from TBBM Malang and Surabaya Group",
    emits: "One official status, station availability and hoax clarification for the public",
    href: "/public",
    cta: "Public Risk Portal",
  },
];

export function PipelineStrip() {
  return (
    <section id="architecture" aria-labelledby="architecture-title" className="mx-auto max-w-7xl px-5 sm:px-8">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:items-end">
        <h2 id="architecture-title" className="font-display text-3xl font-semibold tracking-tight">
          Three-tier governance pipeline
        </h2>
        <p className="max-w-2xl text-muted">
          Each layer hands a deterministic signal to the next, so a falling ratio at a Jember pump
          becomes an enforced quota and a signed circular on the same timeline.
        </p>
      </div>

      <ol className="relative mt-10 grid gap-4 lg:grid-cols-3 lg:gap-0">
        <span
          aria-hidden="true"
          className="absolute left-0 right-0 top-[27px] hidden h-px bg-line-strong lg:block"
        />
        {LAYERS.map(({ tier, title, Icon, formula, reads, emits, href, cta }) => (
          <li key={tier} className="relative flex flex-col lg:pr-6">
            <div className="relative z-10 mb-4 flex items-center gap-3">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-pill border border-line-strong bg-canvas text-accent">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="bg-canvas pr-3 font-mono text-xs font-medium text-muted">
                {tier}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-3 rounded-md bg-surface p-5 transition-transform duration-200 hover:-translate-y-0.5">
              <h3 className="font-display text-xl font-semibold">{title}</h3>
              <p className="w-fit rounded-xs bg-accent-soft px-2 py-1 font-mono text-[13px] text-on-accent-soft">
                {formula}
              </p>
              <dl className="flex flex-col gap-2 text-sm">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Reads</dt>
                  <dd>{reads}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Emits</dt>
                  <dd>{emits}</dd>
                </div>
              </dl>
              <Link
                href={href}
                className="mt-auto inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline"
              >
                {cta}
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
