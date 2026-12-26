import type { LandingComparison } from "@/lib/telemetry/snapshots";
import { TwoWeekReplay } from "./two-week-replay";

const nf = new Intl.NumberFormat("en-US");

function hours(value: number | null): string {
  return value === null ? "Never" : nf.format(value);
}

export function TwoWeekTest({ comparison }: { comparison: LandingComparison }) {
  const { noSystem, v2, totalSpbu } = comparison;
  const rows = [
    ["Hours until the circular is out", hours(noSystem.policyResponseHours), hours(v2.policyResponseHours)],
    [`Stations that ran dry, of ${totalSpbu}`, nf.format(noSystem.spbuEverEmpty), nf.format(v2.spbuEverEmpty)],
    ["Station hours without fuel", nf.format(noSystem.stockoutHours), nf.format(v2.stockoutHours)],
    ["Rightful demand not served", `${nf.format(noSystem.unservedKL)} kL`, `${nf.format(v2.unservedKL)} kL`],
  ];

  return (
    <section id="two-weeks" aria-labelledby="two-weeks-title">
      <div className="landing-split">
        <div>
          <h2 id="two-weeks-title" className="headline">
            Same two weeks, run twice.
          </h2>
          <p className="mt-6 max-w-md text-muted">
            Simulated Telemetry Sandbox. One 14-day disruption, calibrated on Jember demand, once
            without and once with SI-TANGGAP.
          </p>
        </div>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">14-day outcomes without and with SI-TANGGAP</caption>
          <thead>
            <tr className="border-b-[3px] border-ink">
              <th scope="col" className="pb-2">
                <span className="sr-only">Outcome</span>
              </th>
              <th scope="col" className="pb-2 font-semibold">
                Without
              </th>
              <th scope="col" className="pb-2 font-semibold text-accent">
                With
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, without, withSystem]) => (
              <tr key={label} className="border-b border-line">
                <th scope="row" className="w-1/2 py-5 pr-4 font-normal">
                  {label}
                </th>
                <td className="whitespace-nowrap pr-4 font-display text-2xl font-medium sm:text-4xl">{without}</td>
                <td className="whitespace-nowrap font-display text-2xl font-extrabold text-accent sm:text-4xl">
                  {withSystem}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TwoWeekReplay comparison={comparison} />
    </section>
  );
}
