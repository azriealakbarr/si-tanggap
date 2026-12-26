import { describe, expect, it } from "vitest";
import { formatSimClock, formatSlaClock } from "../format";

describe("telemetry formatting", () => {
  it("formats simulation hours as day and clock", () => {
    expect(formatSimClock(0)).toBe("Day 1 · 00:00");
    expect(formatSimClock(44.25)).toBe("Day 2 · 20:15");
  });

  it("formats SLA countdown, closure and absence", () => {
    expect(formatSlaClock({ status: "CRISIS", remainingHours: 22.25, closedInHours: null })).toBe("22:15:00");
    expect(formatSlaClock({ status: "CRISIS", remainingHours: null, closedInHours: 1.25 })).toBe("Closed in 1h 15m");
    expect(formatSlaClock(null)).toBe("No open SLA");
  });
});
