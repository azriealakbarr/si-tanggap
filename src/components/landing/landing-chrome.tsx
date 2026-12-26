import Link from "next/link";
import { BrandSymbol } from "@/components/brand/brand-mark";
import { WORKSPACES } from "@/components/shell/workspaces";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const SECTIONS = [
  { href: "#telemetry", label: "Telemetry" },
  { href: "#architecture", label: "Architecture" },
  { href: "#evidence", label: "Evidence" },
  { href: "#impact", label: "SDG Impact" },
];

export function LandingHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-3 sm:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-sm">
          <BrandSymbol className="h-8 w-8" />
          <span className="font-display text-[15px] font-bold tracking-tight">SI-TANGGAP</span>
          <span className="rounded-xs bg-subtle px-1.5 py-0.5 font-mono text-xs text-muted">v2</span>
        </Link>
        <nav aria-label="Overview sections" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {SECTIONS.map((section) => (
              <li key={section.href}>
                <a
                  href={section.href}
                  className="inline-flex min-h-9 items-center rounded-sm px-3 text-sm text-muted hover:bg-subtle hover:text-ink"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/pemda"
            className="inline-flex min-h-11 items-center rounded-sm bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover md:min-h-9"
          >
            Command Desk
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 text-sm sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <BrandSymbol className="h-7 w-7" />
            <span className="font-display font-bold tracking-tight">SI-TANGGAP v2</span>
          </div>
          <p className="max-w-sm text-muted">
            GIVA Innovation Challenge 2026, Track 3: Digital Transformation & Social Equity. Team
            ya allah please be nice, Department of IT, Politeknik Negeri Jember.
          </p>
        </div>
        <nav aria-label="Workspaces">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">Workspaces</p>
          <ul className="flex flex-col">
            {WORKSPACES.map((w) => (
              <li key={w.href}>
                <Link href={w.href} className="inline-flex min-h-9 items-center hover:text-accent">
                  {w.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-2 text-muted">
          <p className="text-xs font-semibold uppercase tracking-[0.12em]">Colophon</p>
          <p>Set in Space Grotesk, IBM Plex Sans and JetBrains Mono.</p>
          <p>
            Station telemetry, tanker positions and ANPR frames on this site are simulated. License
            plates are pseudonymized under UU PDP Law No. 27/2022.
          </p>
        </div>
      </div>
    </footer>
  );
}
