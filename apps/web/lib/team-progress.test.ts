import { describe, expect, it } from "vitest";
import { getTeamProgress } from "./team-progress";

function weightFor(status: string) {
  switch (status) {
    case "ready":
      return 1;
    case "foundation":
      return 0.7;
    case "in-progress":
      return 0.4;
    case "planned":
    default:
      return 0;
  }
}

describe("team progress", () => {
  it("keeps lane counts and percentages internally consistent", () => {
    const lanes = getTeamProgress();

    expect(lanes).toHaveLength(3);

    for (const lane of lanes) {
      const totalCount =
        lane.counts.ready +
        lane.counts.foundation +
        lane.counts.inProgress +
        lane.counts.planned;

      const expectedPercent = lane.apps.length
        ? Math.round(
            (lane.apps.reduce((sum, app) => sum + weightFor(app.status), 0) /
              lane.apps.length) *
              100
          )
        : 0;

      expect(totalCount).toBe(lane.apps.length);
      expect(lane.percent).toBe(expectedPercent);
      expect(lane.percent).toBeGreaterThanOrEqual(0);
      expect(lane.percent).toBeLessThanOrEqual(100);
    }
  });

  it("keeps key apps assigned to the expected developer lanes", () => {
    const lanes = getTeamProgress();
    const dev1 = lanes.find((lane) => lane.key === "dev1");
    const dev2 = lanes.find((lane) => lane.key === "dev2");
    const dev3 = lanes.find((lane) => lane.key === "dev3");

    expect(dev1?.apps.some((app) => app.slug === "books")).toBe(true);
    expect(dev1?.apps.some((app) => app.slug === "spend")).toBe(true);
    expect(dev1?.apps.some((app) => app.slug === "build")).toBe(true);
    expect(dev1?.apps.some((app) => app.slug === "flow")).toBe(true);
    expect(dev1?.apps.some((app) => app.slug === "checkout")).toBe(true);
    expect(dev1?.apps.some((app) => app.slug === "billing")).toBe(true);
    expect(dev2?.apps.some((app) => app.slug === "voice")).toBe(true);
    expect(dev2?.apps.some((app) => app.slug === "music")).toBe(true);
    expect(dev3?.apps.some((app) => app.slug === "assist")).toBe(true);
    expect(dev3?.apps.some((app) => app.slug === "build")).toBe(false);
    expect(dev3?.apps.some((app) => app.slug === "billing")).toBe(false);
  });
});
