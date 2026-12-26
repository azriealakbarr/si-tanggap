import Link from "next/link";

const COPIES = [
  {
    ply: "regency",
    title: "Regency signs",
    body: "Sees which stations will run dry before their tanker, every 15 minutes. Approves five directives with one signature.",
    rule: "Signed within 24 h",
    href: "/pemda",
    cta: "Open the Regency desk",
  },
  {
    ply: "pertamina",
    title: "Pertamina sends",
    body: "Gets the fuel request as soon as it is signed, and sends tankers from Malang and Surabaya.",
    rule: "Up to 480 kL a day extra",
    href: "/pertamina",
    cta: "Open the Pertamina desk",
  },
  {
    ply: "pumps",
    title: "Pumps hold the line",
    body: "Plate cameras cap daily litres and refuse jerrycans, even when the network is down. Plates are stored as tokens.",
    rule: "5 L, 20 L, 60 L a day",
    href: "/pos",
    cta: "Open the pumps",
  },
  {
    ply: "citizens",
    title: "Citizens know",
    body: "One official answer: which station near you has fuel, how long the queue is, and which rumours are false.",
    rule: "Bulletin every 3 h",
    href: "/public",
    cta: "Open the citizen page",
  },
] as const;

export function FourCopies() {
  return (
    <section id="four-copies" aria-labelledby="copies-title">
      <h2 id="copies-title" className="headline mb-10 md:mb-14">
        One letter, four copies.
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {COPIES.map((copy) => (
          <li
            key={copy.ply}
            data-ply={copy.ply}
            className="flex min-h-80 flex-col rounded-md bg-sheet p-7 text-on-sheet"
          >
            <h3 className="font-display text-4xl font-extrabold leading-[0.95] tracking-tight">{copy.title}</h3>
            <p className="mt-4">{copy.body}</p>
            <p className="mb-6 mt-4 font-mono text-sm">{copy.rule}</p>
            <Link
              href={copy.href}
              className="mt-auto inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4 hover:decoration-2"
            >
              {copy.cta}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
