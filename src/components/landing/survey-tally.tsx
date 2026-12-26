/** Respondents by first source: 55.5%, 29.7% and 3.1% of n = 128; the rest is the remainder. */
const FIRST_SOURCE = [
  { label: "Social media", people: 71, share: "55.5%" },
  { label: "Word of mouth", people: 38, share: "29.7%" },
  { label: "Everyone else", people: 15, share: "11.7%" },
  { label: "Government or Pertamina", people: 4, share: "3.1%", official: true },
];

function TallyGroup({ count }: { count: number }) {
  return (
    <svg viewBox="0 0 42 30" className="h-7 w-auto" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round">
        {Array.from({ length: Math.min(count, 4) }, (_, i) => (
          <path key={i} pathLength={1} className="tally-stroke" d={`M${6 + i * 8} 2l1.5 26`} />
        ))}
        {count === 5 ? <path pathLength={1} className="tally-stroke" d="M2 24L40 6" /> : null}
      </g>
    </svg>
  );
}

export function SurveyTally() {
  return (
    <section id="what-happened" aria-labelledby="tally-title" className="landing-split">
      <div>
        <h2 id="tally-title" className="headline">
          Who told you first?
        </h2>
        <p className="mt-6 max-w-md text-lg">
          We asked 128 fuel users in Jember where they first heard about the shortage. Every stroke
          is one person.
        </p>
      </div>
      <dl className="divide-y divide-line border-y border-line">
        {FIRST_SOURCE.map((row) => (
          <div
            key={row.label}
            className={`grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-4 sm:grid-cols-[8.5rem_1fr_4rem] ${
              row.official ? "text-accent" : ""
            }`}
          >
            <dt className="font-semibold leading-tight">{row.label}</dt>
            <dd className="flex flex-wrap gap-x-1.5 gap-y-2 max-sm:order-last max-sm:col-span-2">
              <span className="sr-only">{row.people} people</span>
              {Array.from({ length: Math.ceil(row.people / 5) }, (_, i) => (
                <TallyGroup key={i} count={Math.min(5, row.people - i * 5)} />
              ))}
            </dd>
            <dd className="text-right font-mono font-medium">{row.share}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
