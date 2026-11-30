import { describe, expect, it } from "vitest";
import en from "../../langs/en_lang.json";
import hu from "../../langs/hu_lang.json";
import {
  findStepOnPage,
  getStepProgress,
  getTourSteps,
  TUTORIAL_TOURS,
} from "./tutorialTours";

describe("TUTORIAL_TOURS", () => {
  it.each(Object.entries(TUTORIAL_TOURS))(
    "%s has copy for every step in both languages",
    (_, steps) => {
      for (const step of steps.filter((s) => s.target)) {
        for (const lang of [hu, en]) {
          const copy = (
            lang.tutorial.steps as Record<
              string,
              { title: string; text: string; detail: string }
            >
          )[step.id];
          expect(copy?.title, `${step.id}.title`).toBeTruthy();
          expect(copy?.text, `${step.id}.text`).toBeTruthy();
          expect(copy?.detail, `${step.id}.detail`).toBeTruthy();
        }
      }
    },
  );

  it("opens and closes the dashboard around the strategic dashboard steps", () => {
    const steps = TUTORIAL_TOURS.strategic;
    const first = steps.findIndex((s) => s.page === "dashboard");
    const last = steps.map((s) => s.page).lastIndexOf("dashboard");
    expect(steps[first - 1].action).toBe("openDashboard");
    expect(steps[last].action).toBe("closeDashboard");
  });
});

describe("findStepOnPage", () => {
  it("skips the dashboard steps when the player is back on the map", () => {
    const steps = TUTORIAL_TOURS.strategic;
    const from = steps.findIndex((s) => s.id === "relations");
    expect(steps[findStepOnPage(steps, from, "map")!].id).toBe("menu");
  });

  it("finds nothing when no later step is on the page", () => {
    expect(
      findStepOnPage(TUTORIAL_TOURS.classic, 1, "question"),
    ).toBeUndefined();
  });
});

describe("getTourSteps", () => {
  it("leaves out the desktop-only help button on mobile", () => {
    const ids = (layout: "desktop" | "mobile") =>
      getTourSteps("classic", layout).map((step) => step.id);
    expect(ids("desktop")).toContain("help");
    expect(ids("mobile")).not.toContain("help");
  });

  it("ends the map tours by picking a district and visiting it", () => {
    for (const tour of ["classic", "strategic"] as const) {
      const steps = getTourSteps(tour, "mobile");
      const pick = steps.findIndex((s) => s.waitFor === "districtSelected");
      expect(pick).toBeGreaterThan(0);
      expect(steps.at(-1)?.target).toBe("visit");
    }
  });
});

describe("getStepProgress", () => {
  it("counts only the steps that point at something", () => {
    const steps = getTourSteps("classic", "desktop");
    expect(getStepProgress(steps, 1)).toEqual({
      position: 0,
      total: steps.length - 1,
    });
  });
});
