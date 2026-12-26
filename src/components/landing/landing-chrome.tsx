import Link from "next/link";
import { BrandLink } from "@/components/brand/brand-mark";
import { WORKSPACES } from "@/components/shell/workspaces";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const SECTIONS = [
  { href: "#what-happened", label: "What happened" },
  { href: "#four-copies", label: "Four copies" },
  { href: "#two-weeks", label: "Two weeks, run twice" },
];

export function LandingHeader() {
  return (
    <header className="landing-header">
      <BrandLink />
      <div className="ml-auto flex items-center gap-2 sm:gap-3 lg:gap-8">
        <nav aria-label="Overview sections" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {SECTIONS.map((section) => (
              <li key={section.href}>
                <a
                  href={section.href}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/pemda" className="btn-primary whitespace-nowrap max-sm:px-3">
          Try the demo
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer className="landing-footer">
      <div className="landing-width grid gap-10 py-16 text-sm md:grid-cols-[1.4fr_1fr_1.2fr]">
      <div className="flex flex-col gap-3">
        <BrandLink />
        <p className="max-w-sm text-muted">
          Team ya allah please be nice, Department of IT, Politeknik Negeri Jember. GIVA Innovation
          Challenge 2026, Track 3: Digital Transformation & Social Equity.
        </p>
      </div>
      <nav aria-label="Workspaces">
        <ul className="flex flex-col">
          {WORKSPACES.map((w) => (
            <li key={w.href}>
              <Link
                href={w.href}
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-8"
              >
                {w.navLabel}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="text-muted">
        Station telemetry, tanker positions and ANPR frames on this site are simulated. License
        plates are pseudonymized under UU PDP Law No. 27/2022.
      </p>
      </div>
    </footer>
  );
}
