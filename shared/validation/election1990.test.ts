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

const campaign = "campaigns/1990_rendszervaltas";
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
      "fixtures/1990_second_round.json",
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

describe("1990 parliamentary election", () => {
  it("has a first-round row for every district of the 1990 map", () => {
    expect(firstRound.map((row) => key(row.megyekod, row.oevk)).sort()).toEqual(
      map.map((d) => key(d.maz, d.evk)).sort(),
    );
    expect(regions.reduce((total, r) => total + r.seats, 0)).toBe(152);
  });

  it("reproduces the official seat result", () => {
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
      mdf: [114, 40, 10],
      szdsz: [35, 34, 23],
      fkgp: [11, 16, 17],
      mszp: [1, 14, 18],
      fidesz: [1, 8, 12],
      kdnp: [3, 8, 10],
      agrar: [1, 0, 0],
      fuggetlen_1: [6, 0, 0],
      fidesz_szdsz: [2, 0, 0],
      fidesz_kdnp_szdsz: [1, 0, 0],
      agrar_szfv: [1, 0, 0],
    });
    expect(result.twoRound?.vacantSeats).toBe(0);
    expect(result.twoRound?.nationalSeats).toBe(90);
    expect(
      result.twoRound?.districts.filter((d) => !d.secondRound),
    ).toHaveLength(5);
  });
});
