import Link from "next/link";
import { EvidenceLedger } from "@/components/landing/evidence-ledger";
import { HeroTelemetry } from "@/components/landing/hero-telemetry";
import { LandingFooter, LandingHeader } from "@/components/landing/landing-chrome";
import { PipelineStrip } from "@/components/landing/pipeline-strip";
import { SdgColophon } from "@/components/landing/sdg-colophon";
import { buildLandingComparison } from "@/lib/telemetry/snapshots";

export default function HomePage() {
  const comparison = buildLandingComparison();

  return (
    <>
      <LandingHeader />
      <main className="flex flex-col gap-24 pb-24 md:gap-32">
        <section
          aria-labelledby="hero-title"
          className="mx-auto grid max-w-7xl gap-10 px-5 pt-12 sm:px-8 md:pt-16 lg:grid-cols-12 lg:gap-12"
        >
          <div className="rise-in flex flex-col gap-6 lg:col-span-5 lg:pt-6">
            <p className="font-mono text-xs font-medium text-muted">
              GIC 2026 · Track 3 · Digital Transformation & Social Equity
            </p>
            <h1
              id="hero-title"
              className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl"
            >
              One crisis timeline for Jember&apos;s 41 fuel stations.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted">
              SI-TANGGAP reads tank sensors, pump sales and tanker GPS every 15 minutes, locks
              hoarding at the pump with Edge-AI ANPR, and moves Pemda and Pertamina Patra Niaga
              from warning to signed response inside a 24-hour SLA.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/pemda"
                className="inline-flex min-h-11 items-center rounded-sm bg-accent px-5 text-sm font-semibold text-on-accent hover:bg-accent-hover"
              >
                Open Regency Command Desk
              </Link>
              <Link
                href="/simulation"
                className="inline-flex min-h-11 items-center rounded-sm border border-line-strong px-5 text-sm font-semibold hover:bg-subtle"
              >
                Compare 14-day runs
              </Link>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-line pt-6">
              <div>
                <dt className="text-xs text-muted">EWS cycle</dt>
                <dd className="font-display text-xl font-semibold">15 min</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">CRISIS SLA</dt>
                <dd className="font-display text-xl font-semibold">&lt; 24 h</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Bridging reserve</dt>
                <dd className="font-display text-xl font-semibold">480 kL/day</dd>
              </div>
            </dl>
          </div>
          <div className="rise-in-delayed lg:col-span-7">
            <HeroTelemetry comparison={comparison} />
          </div>
        </section>

        <PipelineStrip />
        <EvidenceLedger />
        <SdgColophon />
      </main>
      <LandingFooter />
    </>
  );
}
