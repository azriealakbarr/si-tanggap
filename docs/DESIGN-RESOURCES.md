# DESIGN-RESOURCES — Curated External UI & Component References

> External design-engineering references permitted across projects (adapted to SI-TANGGAP's Civic Dispatch & Energy Telemetry visual language in `DESIGN.md`).

1. **Application Shell & Collapsible Sidebar Navigation**
   - Pattern: `21st.dev` / Soft Op collapsible left sidebar (`264px` open -> `76px` circular icon rail with fixed-position icons, right-side hover/focus tooltips, and focus-trapped mobile drawer).
   - Reference: https://21st.dev/
2. **Accessible Primitives & Dialogs**
   - Pattern: `shadcn/ui` accessible focus-trapped drawers, disclosures, switches, and keyboard-navigable tabs (implemented cleanly with native HTML `<dialog>`, ARIA roles, and Tailwind v4 tokens without bloating dependencies).
   - Reference: https://ui.shadcn.com/
3. **Subtle Landing Micro-Interactions**
   - Pattern: `React Bits` & `Motion Primitives` restrained hover/reveal transitions respecting `prefers-reduced-motion: reduce`.
   - Reference: https://www.reactbits.dev/
4. **Geographic Corridor & Station Mapping**
   - Pattern: Clean interactive SVG Jember Regency corridor & 41-SPBU spatial map (zero external tile failure offline, crisp at `300 DPI / @2x` for GIVA paper & poster figures, with optional coordinate tooltip & station status filtering).
   - Data attribution: Station district coordinates grounded in OpenStreetMap (`amenity=fuel`, Kabupaten Jember) and BPS Kabupaten Jember (2025).
5. **Iconography**
   - `lucide-react` domain-specific operational icons only (`ShieldCheck`, `AlertTriangle`, `OctagonAlert`, `Fuel`, `Truck`, `Radio`, `Camera`, `FileCheck2`, `Activity`, `MapPin`, `Users`, `Clock`, `Lock`, `Unlock`, `RefreshCw`, `Download`, `Sun`, `Moon`, `PanelLeftClose`, `PanelLeftOpen`, `Menu`, `X`). Never decorative AI sparkles, stars, or robots.
