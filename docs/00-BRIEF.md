# 00 - BRIEF: SI-TANGGAP v2 (GIC 2026 Track 3)

## 1. Competition Context
- **Event:** GIVA Innovation Challenge (GIC) 2026 — Semifinal
- **Track:** Track 3 — Digital Transformation & Social Equity
- **Team:** ya allah please be nice (Department of IT, Politeknik Negeri Jember, Indonesia)
- **Deliverables Dependent on This Repo:**
  1. High-resolution (`@2x` / 300 DPI) English UI screenshots for the Full Research Paper (`GIC_Paper_Track3_YaAllahPleaseBeNice.pdf`) and Scientific Poster (`GIC_Track3_YaAllahPleaseBeNice.pdf/.jpg`).
  2. Live multi-tab interactive system demonstration for the 1-3 minute Product Video (`GIC_Track3_YaAllahPleaseBeNice.mp4`).
  3. Reproducible deterministic simulation metrics (No System vs v1 Crisis Lock vs v2 Watch+Crisis Pre-emptive Lock) and techno-economic / CO2 impact outputs.

## 2. Verified Empirical Baseline (Jember Regency, 2025-2026)
- **Logistics Bottleneck:** Jember Regency relies on `TBBM Tanjungwangi` (Banyuwangi), absorbing ~40% of its volume (~650 kL/day across 41 stations: 40 SPBUs + 1 fishermen SPBUN in Puger). The Jul 2025 Mount Gumitir closure and Sep 2026 Ketapang Port congestion stretched delivery times from 7h to 12h+ and pushed realized demand to 952 kL/day (+45%).
- **Quantitative Survey (`n = 128` Jember fuel users):**
  - Multiple linear regression: `R² = 0.667` (`Adj. R² = 0.656`, `F(4, 123) = 61.645`, `p < 0.001`).
  - Social influence (`X4`) is the dominant direct driver (`β = 0.705`, `t = 11.330`, `p < 0.001`); together with information asymmetry (`X1`) and perceived disruption (`X2`) it significantly elevates anxiety (`X3`, `R² = 0.517`).
  - Only **3.1%** first learned of shortages from official Government/Pertamina channels (vs 55.5% social media, 29.7% word-of-mouth).
  - **82.0%** purchased black-market retail fuel (median IDR 15,000/L; 16.3% paid >= IDR 20,000/L) despite only **10.9%** hoarding at home, confirming organized commercial scalpers drive tank depletion.
  - **72.7%** earn < IDR 1M/month; **54.7%** were late or unable to work/attend school; emergency WFH/remote schooling circulars arrived **5 days (120 hours)** late in Jul 2025.
  - Public acceptance of SI-TANGGAP: **3.97 / 5.00** (81.3% official updates, 77.3% jerrycan blocking, 71.9% plate-based daily quota).

## 3. Hard Boundaries & Assumptions
- **Privacy (UU PDP Law No. 27/2022):** Vehicle license plates are pseudonymized via salted SHA-256 (`plt_<12hex>`) and purged automatically once regional status returns to `NORMAL`.
- **Commercial Confidentiality:** The Public Portal displays categorical availability (`Safe`, `Watch`, `Critical`, `Empty`) and queue estimates only, never exact tank volumes in liters.
- **Honest Simulation Labeling:** All 41-SPBU real-time telemetry, tanker GPS positions, and ANPR frames in this web application are simulated and explicitly badged `Simulated Telemetry Sandbox`.
