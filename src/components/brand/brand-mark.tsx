/** Civic corridor fuel shield (docs/brand/GUIDELINES.md). Colors follow theme tokens. */
export function BrandSymbol({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <path
        d="M32 4 L54 11 V29 C54 43.5 45 54 32 60 C19 54 10 43.5 10 29 V11 Z"
        fill="var(--accent-primary)"
      />
      <path
        d="M32 15 C32 15 21 28 21 37 A11 11 0 0 0 43 37 C43 28 32 15 32 15 Z"
        fill="var(--accent-on-primary)"
      />
      <path
        d="M24.5 40.5 L29.5 35.5 L33.5 38.5 L38 33"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="38" cy="33" r="2.25" fill="var(--accent-primary)" />
    </svg>
  );
}
