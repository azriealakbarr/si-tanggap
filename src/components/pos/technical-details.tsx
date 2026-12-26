import type { FrameVerdict } from "@/lib/engine/anpr-presets";
import type { SimulationState } from "@/lib/engine/types";
import type { LedgerStatus, SimulatorState } from "@/lib/pos/anpr-simulator";
import { formatPercent } from "@/lib/ui/format";

const LEDGER_LABEL: Record<LedgerStatus, string> = {
  preview: "Edge preview, not committed",
  pending: "Committing",
  committed: "MQTT synced",
  buffered: "In the Redis queue, link offline",
  rejected: "Not recorded",
};

const yesNo = (value: boolean) => (value ? "Yes" : "No");

export function TechnicalDetails({
  lane,
  verdict,
  lock,
  waiting,
}: {
  lane: SimulatorState;
  verdict: FrameVerdict;
  lock: SimulationState["crisisMode"];
  waiting: number;
}) {
  const { frame, fingerprint, source } = lane.capture;
  const facts: { label: string; value: string; code?: boolean }[] = [
    { label: "Frame source", value: source.label },
    { label: "Object confidence, YOLO", value: formatPercent(frame.yoloConfidence) },
    { label: "Plate confidence, OCR", value: formatPercent(frame.ocrConfidence) },
    { label: "Plate, normalized", value: verdict.normalizedPlate ?? "Unreadable", code: true },
    { label: "Plate token, SHA-256", value: verdict.plateToken ?? "Not issued", code: true },
    { label: "Frame fingerprint", value: fingerprint, code: true },
    { label: "Jerrycan", value: yesNo(frame.jerrycanDetected) },
    { label: "Modified tank", value: yesNo(frame.modifiedTankDetected) },
    { label: "Exemption letter", value: frame.officialExemptionLetter ? "Verified" : "None" },
    { label: "Manual review", value: verdict.requiresManualReview ? "Required" : "Not required" },
    { label: "Verdict code", value: verdict.reason, code: true },
    { label: "Most this plate can buy now", value: verdict.maxLiters === null ? "No cap" : `${verdict.maxLiters} L` },
    { label: "Pump lock", value: lock.active ? `Active, ${lock.triggerTier ?? "manual"}` : "Standby" },
    { label: "Ledger", value: LEDGER_LABEL[lane.ledger] },
    { label: "Redis local queue", value: `${waiting} pending` },
    { label: "MQTT topic", value: verdict.mqttTopic, code: true },
    { label: "Quota topic", value: "sitanggap/jbr/pos/quota-config", code: true },
  ];
  return (
    <dl className="fact-list -mt-2 [&>div:first-child]:border-t-0">
      {facts.map(({ label, value, code }) => (
        <div key={label}>
          <dt className="text-muted">{label}</dt>
          <dd className={code ? "font-mono text-sm font-normal!" : undefined}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
