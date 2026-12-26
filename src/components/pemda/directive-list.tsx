import type { PolicyRecommendation } from "@/lib/engine/types";

type Recipient = "pertamina" | "pumps" | "citizens";

const RECIPIENT_LABEL: Record<Recipient, string> = {
  pertamina: "Pertamina",
  pumps: "Pumps",
  citizens: "Citizens",
};

/** Desk wording and recipients per directive id; ids and owners stay with the engine config. */
const DIRECTIVES: Record<string, { title: string; copies: readonly Recipient[] }> = {
  "official-info": { title: "One official status and station map", copies: ["citizens"] },
  "field-standby": { title: "Transport office, Satpol PP and police on standby", copies: ["pumps"] },
  "reserve-prep": { title: "Stage tankers at Malang and Surabaya", copies: ["pertamina"] },
  wfh: { title: "Work and school from home", copies: ["citizens"] },
  "priority-lane": { title: "Priority lanes for essential workers", copies: ["pumps", "citizens"] },
  "service-hours": { title: "Fuel sold 05:00 to 22:00 only", copies: ["pumps", "citizens"] },
  "pos-lock": { title: "Daily limit per plate, no jerrycans", copies: ["pumps", "citizens"] },
  "supply-diversion": { title: "Bring fuel from Malang and Surabaya", copies: ["pertamina"] },
};

function CopyChip({ to }: { to: Recipient }) {
  return (
    <span data-ply={to} className="tag bg-sheet text-on-sheet">
      {RECIPIENT_LABEL[to]}
    </span>
  );
}

export function DirectiveList({
  items,
  checked,
  disabled,
  onToggle,
}: {
  items: readonly PolicyRecommendation[];
  checked: (item: PolicyRecommendation) => boolean;
  disabled: (item: PolicyRecommendation) => boolean;
  onToggle?: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={item.id}>
          <label className="flex min-h-15 flex-wrap items-center gap-x-3.5 gap-y-2 py-2">
            <input
              type="checkbox"
              className="h-5.5 w-5.5 shrink-0 accent-accent"
              checked={checked(item)}
              disabled={disabled(item)}
              onChange={() => onToggle?.(item.id)}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold leading-snug">{DIRECTIVES[item.id]?.title ?? item.label}</span>
              <span className="block text-sm text-muted">
                {item.owner.replace(" -> ", " to ")}
              </span>
            </span>
            <span className="flex gap-1.5 max-sm:w-full max-sm:pl-9">
              {DIRECTIVES[item.id]?.copies.map((to) => <CopyChip key={to} to={to} />)}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
