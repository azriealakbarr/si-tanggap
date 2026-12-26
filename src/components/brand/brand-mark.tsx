import Link from "next/link";

/** One circular folded into four copies, read as an S (docs/brand/GUIDELINES.md). */
function BrandSymbol({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <path d="M58 3H24L6 21H40Z" fill="var(--brand-fold)" />
      <path d="M6 21H40L49 32H15Z" fill="var(--brand-shade)" />
      <path d="M15 32H49L58 43H24Z" fill="var(--brand-fold)" />
      <path d="M58 43H24L6 61H40Z" fill="var(--brand-tip)" />
    </svg>
  );
}

export function BrandLink() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-display text-xl font-extrabold tracking-tight sm:gap-2 sm:text-2xl">
      <BrandSymbol className="h-7 w-7 shrink-0" />
      SI-TANGGAP
    </Link>
  );
}
