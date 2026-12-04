import { CampaignState, Meter, MeterEffect } from "@shared/types";
import { applyMeterEffects, buildMeterViews } from "./Meters";

const war: Meter = {
  id: "war",
  title: "Esély a háborúra",
  description: "Ha a válság végén a sorsolás alatta marad, kitör a háború.",
};

const start = { turn: 4 } as CampaignState;
const rolling = (value: number) => () => value / 100;

const apply = (
  state: CampaignState,
  effects: MeterEffect[],
  random = rolling(50),
) => applyMeterEffects(state, effects, [war], random);

const meter = (state: CampaignState) => state.politicalDashboard?.meters?.war;

describe("Meters", () => {
  it("starts a meter with a stored roll and keeps it in range", () => {
    const state = apply(start, [
      { type: "set-meter", meterId: "war", value: 80 },
      { type: "shift-meter", meterId: "war", delta: 20 },
      { type: "shift-meter", meterId: "war", delta: 15 },
    ]);

    expect(meter(state)).toEqual({ value: 100, roll: 50, changedAtTurn: 4 });
  });

  it("draws the roll only once", () => {
    const first = apply(start, [
      { type: "set-meter", meterId: "war", value: 60 },
    ]);
    const later = apply(
      first,
      [{ type: "shift-meter", meterId: "war", delta: -10 }],
      rolling(3),
    );

    expect(meter(later)).toMatchObject({ value: 50, roll: 50 });
  });

  it("guarantees peace from the worst start when the meter is set to zero", () => {
    const state = apply(
      start,
      [
        { type: "set-meter", meterId: "war", value: 80 },
        { type: "shift-meter", meterId: "war", delta: 20 },
        { type: "set-meter", meterId: "war", value: 0 },
        { type: "resolve-meter", meterId: "war" },
      ],
      rolling(0),
    );

    expect(meter(state)).toMatchObject({ value: 0, outcome: "miss" });
  });

  it("hits below the value and misses from the value up", () => {
    const at = (roll: number) =>
      meter(
        apply(
          start,
          [
            { type: "set-meter", meterId: "war", value: 70 },
            { type: "resolve-meter", meterId: "war" },
          ],
          rolling(roll),
        ),
      )?.outcome;

    expect(at(69)).toBe("hit");
    expect(at(70)).toBe("miss");
  });

  it("leaves a resolved meter alone", () => {
    const resolved = apply(start, [
      { type: "set-meter", meterId: "war", value: 70 },
      { type: "resolve-meter", meterId: "war" },
    ]);
    const after = apply(resolved, [
      { type: "set-meter", meterId: "war", value: 0 },
      { type: "resolve-meter", meterId: "war" },
    ]);

    expect(meter(after)).toEqual(meter(resolved));
  });

    it("shows only the meters that have started unless initialValue is set", () => {
    const config = { politicalConfig: { meters: [war] } } as never;

    expect(buildMeterViews(start, config)).toEqual([]);
    expect(
      buildMeterViews(
        apply(start, [{ type: "set-meter", meterId: "war", value: 40 }]),
        config,
      ),
    ).toEqual([
      {
        id: "war",
        title: war.title,
        description: war.description,
        icon: undefined,
        value: 40,
        min: 0,
        max: 100,
        outcome: undefined,
      },
    ]);

        const withInitial: Meter = { ...war, initialValue: 30 };
        expect(
            buildMeterViews(start, {
                politicalConfig: { meters: [withInitial] },
            } as never),
        ).toMatchObject([{ id: "war", value: 30, outcome: undefined }]);

        const shifted = applyMeterEffects(
            start,
            [{ type: "shift-meter", meterId: "war", delta: 15 }],
            [withInitial],
            rolling(50),
        );
        expect(meter(shifted)).toMatchObject({ value: 45, roll: 50 });
  });
});
