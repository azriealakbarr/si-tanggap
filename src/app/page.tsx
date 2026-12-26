import { EvidenceLedger } from "@/components/landing/evidence-ledger";
import { FourCopies } from "@/components/landing/four-copies";
import { HeroStory } from "@/components/landing/hero-story";
import { LandingFooter, LandingHeader } from "@/components/landing/landing-chrome";
import { SdgColophon } from "@/components/landing/sdg-colophon";
import { SurveyTally } from "@/components/landing/survey-tally";
import { TwoWeekTest } from "@/components/landing/two-week-test";
import { DEFAULT_SCENE_ID } from "@/components/shell/workspaces";
import { createScene } from "@/lib/engine/scenes";
import { stationsShortOfTanker } from "@/lib/telemetry/shortfall";
import { buildLandingComparison } from "@/lib/telemetry/snapshots";

export default function HomePage() {
  const comparison = buildLandingComparison();
  const signedHours = comparison.v2.policyResponseHours ?? 0;
  const stations = createScene(DEFAULT_SCENE_ID)?.spbu ?? [];
  const shortIds = new Set(stationsShortOfTanker(stations).map((s) => s.id));
  const shortStations = stations.map((s) => shortIds.has(s.id));

  return (
    <>
      <LandingHeader />
      <main>
        <HeroStory signedHours={signedHours} shortStations={shortStations} />
        <div className="landing-width flex flex-col gap-28 pb-28 md:gap-44 md:pb-44">
          <FourCopies />
          <SurveyTally />
          <EvidenceLedger />
          <TwoWeekTest comparison={comparison} />
          <SdgColophon />
        </div>
      </main>
      <LandingFooter />
    </>
  );
}
