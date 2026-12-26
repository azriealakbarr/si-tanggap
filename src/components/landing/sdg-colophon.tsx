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
    <section aria-labelledby="impact-title" className="landing-split">
      <h2 id="impact-title" className="headline">
        Two goals it answers to.
      </h2>
      <dl className="divide-y divide-line border-t-[3px] border-ink">
        {GOALS.map((g) => (
          <div key={g.goal} className="grid gap-2 py-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
            <dt className="font-display text-4xl font-medium leading-none">{g.goal}</dt>
            <dd>
              <p className="font-semibold">{g.name}</p>
              <p className="text-sm text-muted">{g.target}</p>
              <p className="mt-2">{g.contribution}</p>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
