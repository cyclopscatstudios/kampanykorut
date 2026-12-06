import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateTwoRoundMixedResults,
  type TwoRoundMixedConfig,
} from "@shared/domain/results/TwoRoundMixedCalculator";
import type {
  CandidateListData,
  DistrictPoligon,
  ParliamentaryElectionConfig,
  PartyListData,
  ProportionalRegion,
} from "@shared/types";
import { describe, expect, it } from "vitest";

const publicDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../apps/kampanykorut/public",
);

const read = <T>(path: string): T =>
  JSON.parse(readFileSync(join(publicDir, path), "utf8"));

const campaign = "campaigns/2010_az-orban-faktor";
const firstRound = read<CandidateListData[]>(
  `${campaign}/oevk_constituency_results.json`,
);
const lists = read<PartyListData[]>(`${campaign}/oevk_list_results.json`);
const regions = read<ProportionalRegion[]>(`${campaign}/regions.json`);
const electionConfig = read<ParliamentaryElectionConfig>(
  `${campaign}/election_config.json`,
);
const secondRound: CandidateListData[] = JSON.parse(
  readFileSync(
    join(
      dirname(fileURLToPath(import.meta.url)),
      "fixtures/2006_second_round.json",
    ),
    "utf8",
  ),
);
const map = read<DistrictPoligon[]>(
  "assets/jsons/shared/valasztokerulet_1990.json",
);

const config = {
  ...electionConfig,
  election: { ...electionConfig.election, regions },
} as TwoRoundMixedConfig;

const key = (megyekod: number | string, oevk: number | string) =>
  `${Number(megyekod)}-${Number(oevk)}`;

describe("2006 parliamentary election (base of the 2010 campaign)", () => {
  it("has a first-round row for every district of the 1990 map", () => {
    expect(firstRound.map((row) => key(row.megyekod, row.oevk)).sort()).toEqual(
      map.map((d) => key(d.maz, d.evk)).sort(),
    );
    expect(regions.reduce((total, r) => total + r.seats, 0)).toBe(152);
  });

  it("keeps the official territorial seats once joint candidates are split", () => {
    const result = calculateTwoRoundMixedResults(firstRound, lists, config, {
      secondRoundResults: secondRound,
    });
    const seats = Object.fromEntries(
      result.mandates
        .filter((m) => m.totalSeats > 0)
        .map((m) => [
          m.party,
          [m.constituencySeats, m.territorialSeats ?? 0, m.listSeats],
        ]),
    );

    expect(seats).toEqual({
      fidesz: [71, 69, 26],
      mszp: [101, 71, 19],
      szdsz: [3, 4, 10],
      mdf: [0, 2, 9],
      somogyert: [1, 0, 0],
    });
    expect(result.twoRound?.vacantSeats).toBe(0);
  });
});
