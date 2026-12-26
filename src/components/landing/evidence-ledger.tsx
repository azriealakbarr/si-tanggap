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
    detail: "t = 11.330 · p < 0.001; with information asymmetry and perceived disruption it also raises anxiety (R² = 0.517)",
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

const CORRIDOR = [
  { figure: "650 kL/day", detail: "Normal demand across 41 SPBUs, about 40% of TBBM Tanjungwangi volume" },
  { figure: "7h to 12h+", detail: "Tanker lead time after the Jul 2025 Mount Gumitir closure and Sep 2026 Ketapang Port congestion" },
  { figure: "952 kL/day", detail: "Realized demand under panic buying, 45% above baseline" },
  { figure: "120 h", detail: "Delay before WFH and remote schooling circulars reached residents in Jul 2025" },
];

export function EvidenceLedger() {
  return (
    <section aria-labelledby="evidence-title" className="landing-split">
      <h2 id="evidence-title" className="headline">
        Panic travels person to person.
      </h2>
      <div>
        <dl className="divide-y divide-line border-t-[3px] border-ink">
          {LEDGER.map((row) => (
            <div key={row.figure} className="grid gap-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
              <dt className="font-display text-4xl font-medium leading-none tracking-tight">{row.figure}</dt>
              <dd>
                <p className="font-semibold">{row.finding}</p>
                <p className="mt-1 text-sm text-muted">{row.detail}</p>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          Source: team survey of Jember fuel users (n = 128), reported in the GIC 2026 Track 3 research paper.
        </p>

        <h3 className="mt-14 font-display text-3xl font-extrabold tracking-tight">The road and the numbers behind it</h3>
        <dl className="mt-3 grid gap-x-8 border-t border-line sm:grid-cols-2">
          {CORRIDOR.map((row) => (
            <div key={row.figure} className="border-b border-line py-5">
              <dt className="font-display text-3xl font-medium leading-none">{row.figure}</dt>
              <dd className="mt-2 text-sm text-muted">{row.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          Sources: Hiswana Migas, BPH Migas and ANTARA regional reporting, as cited in the team research paper.
        </p>
      </div>
    </section>
  );
}
