const GOALS = [
  {
    goal: "SDG 9",
    name: "Industry, Innovation and Infrastructure",
    target: "Target 9.1 · resilient infrastructure with equitable access",
    contribution:
      "A 15-minute early warning layer over existing ATG, POS and tanker GPS feeds, with cross-terminal bridging from TBBM Malang and TBBM Surabaya Group when the Tanjungwangi corridor fails.",
  },
  {
    goal: "SDG 10",
    name: "Reduced Inequalities",
    target: "Target 10.2 · social and economic inclusion of all",
    contribution:
      "Plate-based daily quotas and jerrycan blocking keep fuel at the pump for the 72.7% of respondents earning under IDR 1M per month, and for the 54.7% who were late or unable to reach work or school.",
  },
];

export function SdgColophon() {
  return (
    <section id="impact" aria-labelledby="impact-title" className="mx-auto max-w-7xl px-5 sm:px-8">
      <h2 id="impact-title" className="font-display text-3xl font-semibold tracking-tight">
        SDG attribution
      </h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {GOALS.map((g) => (
          <article key={g.goal} className="flex flex-col gap-3 rounded-md bg-surface p-6">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-4xl font-semibold text-accent">{g.goal}</span>
              <h3 className="font-display text-lg font-semibold">{g.name}</h3>
            </div>
            <p className="font-mono text-xs text-muted">{g.target}</p>
            <p className="text-sm leading-relaxed">{g.contribution}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
