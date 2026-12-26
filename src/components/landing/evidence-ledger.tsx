const LEDGER = [
  {
    figure: "n = 128",
    finding: "Jember fuel users surveyed",
    detail: "Quantitative questionnaire, multiple linear regression on panic-buying behavior",
  },
  {
    figure: "R² = 0.667",
    finding: "Share of panic-buying variance explained",
    detail: "Adj. R² = 0.656 · F(4, 123) = 61.645 · p < 0.001",
  },
  {
    figure: "β = 0.705",
    finding: "Social influence is the dominant direct driver",
    detail: "t = 11.330 · p < 0.001; information asymmetry and perceived disruption raise anxiety (R² = 0.517)",
  },
  {
    figure: "82.0%",
    finding: "Bought black-market retail fuel",
    detail: "Median IDR 15,000/L; 16.3% paid IDR 20,000/L or more, while only 10.9% hoarded at home",
  },
  {
    figure: "3.97 / 5.00",
    finding: "Public acceptance of SI-TANGGAP",
    detail: "81.3% back official updates, 77.3% jerrycan blocking, 71.9% plate-based daily quota",
  },
];

const CHANNELS = [
  { label: "Social media", share: 55.5, tone: "bg-line-strong" },
  { label: "Word of mouth", share: 29.7, tone: "bg-line-strong/60" },
  { label: "Official Government or Pertamina channel", share: 3.1, tone: "bg-accent" },
];

const CORRIDOR = [
  { figure: "650 kL/day", detail: "Normal demand across 41 SPBUs, about 40% of TBBM Tanjungwangi volume" },
  { figure: "7h to 12h+", detail: "Tanker lead time after the Jul 2025 Mount Gumitir closure and Sep 2026 Ketapang Port congestion" },
  { figure: "952 kL/day", detail: "Realized demand under panic buying, 45% above baseline" },
  { figure: "120 h", detail: "Delay before WFH and remote schooling circulars reached residents in Jul 2025" },
];

export function EvidenceLedger() {
  return (
    <section id="evidence" aria-labelledby="evidence-title" className="mx-auto max-w-7xl px-5 sm:px-8">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-6 lg:sticky lg:top-8 lg:self-start">
          <div>
            <p className="font-mono text-xs font-medium text-muted">Evidence ledger</p>
            <h2 id="evidence-title" className="mt-2 font-display text-3xl font-semibold tracking-tight">
              What Jember fuel users told us
            </h2>
          </div>

          <figure className="rounded-md bg-surface p-5">
            <figcaption className="text-sm font-medium">
              Where respondents first learned of the shortage
            </figcaption>
            <ul className="mt-4 flex flex-col gap-3">
              {CHANNELS.map((c) => (
                <li key={c.label} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-muted">{c.label}</span>
                    <span className="font-display text-lg font-semibold tabular-nums">{c.share}%</span>
                  </div>
                  <div className="mt-1 h-2 rounded-pill bg-subtle">
                    <div className={`h-2 rounded-pill ${c.tone}`} style={{ width: `${c.share}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">
              Layer 3 replaces the 55.5% social media path with one official source.
            </p>
          </figure>
        </div>

        <div>
          <ol className="divide-y divide-line border-y border-line">
            {LEDGER.map((row) => (
              <li key={row.figure} className="grid gap-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                <p className="font-display text-3xl font-semibold tabular-nums tracking-tight">{row.figure}</p>
                <div>
                  <p className="font-medium">{row.finding}</p>
                  <p className="mt-1 text-sm text-muted">{row.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted">
            Source: team survey of Jember fuel users (n = 128), reported in the GIC 2026 Track 3 research paper.
          </p>

          <h3 className="mt-12 font-display text-xl font-semibold">Supply corridor context</h3>
          <dl className="mt-4 grid gap-px overflow-hidden rounded-md bg-line sm:grid-cols-2">
            {CORRIDOR.map((row) => (
              <div key={row.figure} className="bg-surface p-5">
                <dt className="font-display text-2xl font-semibold tabular-nums">{row.figure}</dt>
                <dd className="mt-1 text-sm text-muted">{row.detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">
            Sources: Hiswana Migas, BPH Migas and ANTARA regional reporting, as cited in the team research paper.
          </p>
        </div>
      </div>
    </section>
  );
}
