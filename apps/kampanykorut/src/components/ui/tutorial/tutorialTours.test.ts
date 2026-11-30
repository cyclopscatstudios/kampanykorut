import { describe, expect, it } from "vitest";
import en from "../../../logic/langs/en_lang.json";
import hu from "../../../logic/langs/hu_lang.json";
import { findStepOnPage, TUTORIAL_TOURS } from "./tutorialTours";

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
    expect(steps[findStepOnPage(steps, from, "map")!].id).toBe("regions");
  });

  it("finds nothing when no later step is on the page", () => {
    expect(
      findStepOnPage(TUTORIAL_TOURS.classic, 1, "question"),
    ).toBeUndefined();
  });
});
