import { describe, expect, it } from "vitest";
import {
  CampaignSource,
  Diagnostic,
  validateCampaign,
} from "./campaignValidator";

type Files = Record<string, unknown>;

const header = { id: "test_campaign", route: "test" };

function validBundle(): Files {
  return {
    "manifest.json": {
      schemaVersion: 1,
      files: {
        electionConfig: "election_config.json",
        voterEnvironmentConfig: "voter.json",
        candidateListData: "candidates.json",
        customGroups: "groups.json",
        playableSides: {
          party_a: {
            candidate_a: {
              questions: "side/questions.json",
              answerEffect: "side/effects.json",
              campaignStrategies: "side/strategies.json",
              advisorFeedback: "side/feedback.json",
              endResults: "side/end.json",
            },
          },
        },
      },
    },
    "election_config.json": {
      listSeats: 93,
      allSeats: 199,
      thresholdPercent: 5,
      districtMap: "2011",
      parties: [
        { id: "party_a", name: "A", color: "#000" },
        { id: "party_b", name: "B", color: "#fff" },
      ],
      partyListVotes: { party_a: 10, party_b: 5, _other: 1 },
      playableSides: [
        {
          id: "party_a",
          label: "A",
          mainCandidates: [{ id: "candidate_a", label: "A" }],
          playableCandidates: ["candidate_a"],
        },
      ],
      electionAssets: [{ id: "party_a", party_logo: "/images/logo.png" }],
    },
    "voter.json": {},
    "candidates.json": [
      { megyekod: 1, oevk: 1, partok: { party_a: 10, party_b: 5 } },
      { megyekod: 1, oevk: 2, partok: { party_a: 3, party_b: 8 } },
    ],
    "groups.json": [
      { id: "my_group", label: "Mine", districts: [{ megyekod: 1, oevk: 2 }] },
    ],
    "side/questions.json": [
      {
        id: "q1",
        question: "?",
        possibleAnswers: [
          { id: "A", label: "a" },
          { id: "B", label: "b" },
        ],
      },
      {
        id: "q2",
        question: "?",
        possibleAnswers: [{ id: "A", label: "a" }],
      },
    ],
    "side/effects.json": [
      {
        id: "q1",
        answers: [
          {
            id: "A",
            effects: [{ type: "uniform-swing", params: { party_a: 1 } }],
          },
          {
            id: "B",
            effects: [
              {
                type: "district-vote-transfer",
                params: [
                  {
                    groupId: "my_group",
                    targetParty: "party_a",
                    amount: 100,
                    from: { type: "party", party: "party_b" },
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "q2",
        answers: [
          {
            id: "A",
            effects: [
              {
                type: "district-vote-transfer",
                params: [
                  { megyekod: 1, oevk: 1, targetParty: "party_b", amount: 50 },
                ],
              },
            ],
            conditionalEffects: [
              {
                if: [{ questionId: "q1", answerId: "A" }],
                mode: "merge",
                effects: [{ type: "turnout-change", params: { party_a: 2 } }],
              },
            ],
          },
        ],
      },
    ],
    "side/strategies.json": [
      {
        id: "s1",
        label: "S1",
        conditions: [
          { questionId: "q1", answerId: "A" },
          { questionId: "q2", answerId: "A" },
        ],
        rewards: [
          {
            minMatches: 2,
            effects: [{ type: "uniform-swing", params: { party_a: 1 } }],
          },
        ],
      },
    ],
    "side/feedback.json": [
      {
        questionId: "q2",
        answers: [{ answerId: "A", text: "ok" }],
        conditionalAnswers: [
          {
            if: [{ questionId: "q1", answerId: "B" }],
            answer: { answerId: "A", text: "after B" },
          },
        ],
      },
    ],
    "side/end.json": {
      playerSideVictory: { title: "win", imageUri: "/images/win.png" },
    },
  };
}

const publicFiles = new Set(["/images/logo.png", "/images/win.png"]);

function sourceFor(files: Files): CampaignSource {
  return {
    readCampaignFile(_route, relativePath) {
      if (!(relativePath in files)) {
        return { ok: false, reason: "missing" };
      }
      const data = files[relativePath];
      if (data === INVALID_JSON) {
        return {
          ok: false,
          reason: "invalid-json",
          message: "Unexpected token",
        };
      }
      return { ok: true, data: structuredClone(data) };
    },
    publicFileExists: (path) => publicFiles.has(path),
  };
}

const INVALID_JSON = Symbol("invalid-json");

function validate(mutate?: (files: Files) => void) {
  const files = validBundle();
  mutate?.(files);
  return validateCampaign(header, sourceFor(files));
}

const codes = (diagnostics: Diagnostic[]) =>
  diagnostics.map((d) => `${d.severity}:${d.code}`);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const file = (files: Files, name: string) => files[name] as any;
const effects = (files: Files) => file(files, "side/effects.json");

describe("validateCampaign", () => {
  it("accepts a valid bundle", () => {
    expect(validate()).toEqual([]);
  });

  it("reports a missing referenced file", () => {
    const result = validate((f) => delete f["side/feedback.json"]);
    expect(result).toEqual([
      expect.objectContaining({
        code: "file-missing",
        file: "side/feedback.json",
      }),
    ]);
  });

  it("reports invalid JSON", () => {
    expect(codes(validate((f) => (f["side/end.json"] = INVALID_JSON)))).toEqual(
      ["error:file-invalid-json"],
    );
  });

  it("rejects paths that escape the campaign folder", () => {
    const result = validate((f) => {
      file(f, "manifest.json").files.customGroups = "../other/groups.json";
    });
    expect(codes(result)).toContain("error:manifest-path-outside-bundle");
  });

  it("rejects an unsupported schema version", () => {
    const result = validate((f) => {
      file(f, "manifest.json").schemaVersion = 2;
    });
    expect(codes(result)).toEqual(["error:schema-version-unsupported"]);
  });

  it("reports an effect nested inside another effect's params", () => {
    const result = validate((f) => {
      effects(f)[0].answers[1].effects[0].params.push({
        type: "district-vote-transfer",
        params: [],
      });
    });
    expect(result).toEqual([
      expect.objectContaining({
        code: "effect-nested",
        path: "/0/answers/1/effects/0/params/1",
      }),
    ]);
  });

  it("reports an effect without a type", () => {
    const result = validate((f) => {
      effects(f)[0].answers[0].effects.push({
        groupId: "my_group",
        targetParty: "party_a",
        amount: 1,
      });
    });
    expect(codes(result)).toEqual(["error:effect-type-unknown"]);
  });

  it("reports unknown district groups, including custom ones", () => {
    const result = validate((f) => {
      effects(f)[0].answers[1].effects[0].params[0].groupId =
        "nagyvarosok_oevk";
    });
    expect(codes(result)).toEqual(["error:unknown-group"]);
  });

  it("accepts default district groups", () => {
    const result = validate((f) => {
      effects(f)[0].answers[1].effects[0].params[0].groupId = "nagyvarosok";
    });
    expect(result).toEqual([]);
  });

  it("reports mixed district target forms", () => {
    const result = validate((f) => {
      effects(f)[0].answers[1].effects[0].params.push({
        megyekod: 1,
        oevk: 1,
        targetParty: "party_a",
        amount: 1,
      });
    });
    expect(codes(result)).toEqual(["error:district-target-mixed"]);
  });

  it("reports unknown districts", () => {
    const result = validate((f) => {
      effects(f)[1].answers[0].effects[0].params[0].oevk = 99;
    });
    expect(codes(result)).toEqual(["error:unknown-district"]);
  });

  it("reports unknown parties in params and vote sources", () => {
    const result = validate((f) => {
      effects(f)[0].answers[0].effects[0].params = { party_x: 1 };
      effects(f)[0].answers[1].effects[0].params[0].from.party = "party_y";
    });
    expect(codes(result)).toEqual([
      "error:unknown-party",
      "error:unknown-party",
    ]);
  });

  it("reports non-numeric effect values", () => {
    const result = validate((f) => {
      effects(f)[0].answers[0].effects[0].params = { party_a: "1" };
    });
    expect(codes(result)).toEqual(["error:effect-value-invalid"]);
  });

  it("reports answers without effects", () => {
    const result = validate((f) => {
      effects(f)[0].answers.pop();
    });
    expect(codes(result)).toEqual(["error:missing-answer-effects"]);
  });

  it("reports effects for answers that do not exist", () => {
    const result = validate((f) => {
      effects(f)[0].answers[1].id = "C";
    });
    expect(codes(result)).toEqual([
      "error:unknown-answer",
      "error:missing-answer-effects",
    ]);
  });

  it("reports duplicate question ids", () => {
    const result = validate((f) => {
      file(f, "side/questions.json")[1].id = "q1";
    });
    expect(codes(result)).toContain("error:duplicate-id");
  });

  it("reports duplicate answer effects", () => {
    const result = validate((f) => {
      effects(f).push(effects(f)[0]);
    });
    expect(codes(result)).toContain("error:duplicate-id");
  });

  it("reports alternatives of unknown or alternative questions", () => {
    expect(
      codes(
        validate((f) => {
          file(f, "side/questions.json")[1].alternativeTo = "q9";
        }),
      ),
    ).toContain("error:unknown-question");
    expect(
      codes(
        validate((f) => {
          file(f, "side/questions.json")[1].alternativeTo = "q1";
        }),
      ),
    ).toEqual([]);
  });

  it("reports conditions on unknown answers", () => {
    const result = validate((f) => {
      effects(f)[1].answers[0].conditionalEffects[0].if[0].answerId = "Z";
    });
    expect(codes(result)).toEqual(["error:unknown-answer"]);
  });

  it("warns about conditions on questions answered later", () => {
    const result = validate((f) => {
      file(f, "side/feedback.json")[0].conditionalAnswers[0].if[0] = {
        questionId: "q2",
        answerId: "A",
      };
    });
    expect(codes(result)).toEqual(["warning:condition-not-yet-answered"]);
  });

  it("reports advisor feedback for answers of another question", () => {
    const result = validate((f) => {
      file(f, "side/feedback.json")[0].conditionalAnswers[0].answer.answerId =
        "B";
    });
    expect(codes(result)).toEqual(["error:unknown-answer"]);
  });

  it("warns about strategies that can never be fulfilled", () => {
    const result = validate((f) => {
      file(f, "side/strategies.json")[0].conditions = [];
    });
    expect(codes(result)).toEqual(["warning:strategy-unreachable"]);
  });

  it("reports missing image assets", () => {
    const result = validate((f) => {
      file(f, "side/end.json").playerSideVictory.imageUri = "/images/nope.png";
    });
    expect(result).toEqual([
      expect.objectContaining({
        code: "asset-missing",
        path: "/playerSideVictory/imageUri",
      }),
    ]);
  });

  it("reports sides and candidates missing from the election config", () => {
    const result = validate((f) => {
      const sides = file(f, "manifest.json").files.playableSides;
      sides.party_a.candidate_x = sides.party_a.candidate_a;
      sides.party_b = {};
    });
    expect(codes(result)).toEqual([
      "error:unknown-candidate",
      "error:unknown-side",
    ]);
  });

  it("reports non-numeric list votes", () => {
    const result = validate((f) => {
      file(f, "election_config.json").partyListVotes.party_b = null;
    });
    expect(codes(result)).toEqual(["error:election-config-invalid"]);
  });

  it("accepts an intro with text", () => {
    const result = validate((f) => {
      file(f, "election_config.json").intro = {
        subtitle: "Magyarország · 2026 tavasza",
        text: "Első bekezdés.\n\nMásodik bekezdés.",
      };
    });
    expect(result).toEqual([]);
  });

  it("reports an intro without text", () => {
    const result = validate((f) => {
      file(f, "election_config.json").intro = { title: "Cím", text: " " };
    });
    expect(codes(result)).toEqual(["error:election-config-invalid"]);
  });

  it("accepts side-keyed base results", () => {
    const result = validate((f) => {
      file(f, "election_config.json").baseResults = {
        party_a: { party_a: -2, party_b: 2, _other: 1 },
      };
    });
    expect(codes(result)).toEqual([]);
  });

  it("reports base results that are not keyed by side", () => {
    const result = validate((f) => {
      file(f, "election_config.json").baseResults = {
        party_a: -2,
        party_c: { party_b: 2 },
      };
    });
    expect(codes(result)).toEqual([
      "error:base-results-invalid",
      "error:base-results-invalid",
    ]);
  });

  describe("election definition", () => {
    const electionConfig = (f: Files) => file(f, "election_config.json");

    it("accepts an explicit parliamentary election", () => {
      const result = validate((f) => {
        electionConfig(f).election = { type: "parliamentary" };
      });
      expect(result).toEqual([]);
    });

    const toMayoral = (f: Files) => {
      const config = electionConfig(f);
      config.election = { type: "mayoral", resultRule: "plurality" };
      delete config.listSeats;
      delete config.allSeats;
      delete config.thresholdPercent;
      delete config.partyListVotes;
      config.parties.push({ id: "candidate_a", name: "A", color: "#111" });
    };

    const toProportional = (regions: unknown) => (f: Files) => {
      electionConfig(f).election = { type: "proportional" };
      file(f, "manifest.json").files.regions = "regions.json";
      f["regions.json"] = regions;
    };

    it("accepts a proportional election whose regions add up", () => {
      expect(
        validate(
          toProportional([
            { id: "north", name: "Észak", seats: 100, megyekods: [1] },
            { id: "south", name: "Dél", seats: 6, megyekods: [2] },
          ]),
        ),
      ).toEqual([]);
    });

    it("reports regions that do not add up or overlap", () => {
      const result = validate(
        toProportional([
          { id: "north", name: "Észak", seats: 100, megyekods: [1, 2] },
          { id: "north", name: "Dél", seats: 0, megyekods: [2] },
        ]),
      );
      expect(codes(result)).toEqual([
        "error:duplicate-id",
        "error:election-config-invalid",
        "error:election-config-invalid",
        "error:election-config-invalid",
      ]);
    });

    it("reports counties of the candidate data that no region covers", () => {
      const result = validate(
        toProportional([
          { id: "south", name: "Dél", seats: 106, megyekods: [2] },
        ]),
      );
      expect(codes(result)).toEqual(["error:region-missing"]);
    });

    it("wants proportional regions in their own file", () => {
      const result = validate((f) => {
        electionConfig(f).election = {
          type: "proportional",
          regions: [{ id: "all", name: "Mind", seats: 106, megyekods: [1, 2] }],
        };
      });
      expect(result.map((d) => [d.code, d.file, d.path])).toEqual([
        [
          "election-config-invalid",
          "election_config.json",
          "/election/regions",
        ],
        ["election-config-invalid", "manifest.json", "/files/regions"],
      ]);
    });

    const toTwoRound =
      (election: Record<string, unknown> = {}, southSeats = 4) =>
      (f: Files) => {
        toProportional([
          { id: "north", name: "Észak", seats: 100, megyekods: [1] },
          { id: "south", name: "Dél", seats: southSeats, megyekods: [2] },
        ])(f);
        electionConfig(f).election = { type: "two-round-mixed", ...election };
      };

    it("accepts a two-round election whose districts, regions and list add up", () => {
      expect(
        validate(
          toTwoRound({
            rules: { qualifyPercent: 15 },
            transfers: { party_b: { party_a: 60, _abstain: 40 } },
          }),
        ),
      ).toEqual([]);
    });

    it("reports a two-round seat count that leaves no room for the districts", () => {
      const result = validate(toTwoRound({}, 6));
      expect(result.map((d) => [d.code, d.file])).toEqual([
        ["election-config-invalid", "candidates.json"],
      ]);
    });

    it("reports unknown two-round rules and transfers over 100%", () => {
      const result = validate(
        toTwoRound({
          rules: { qualifyPercent: -1, runoff: 2 },
          transfers: { party_b: { party_a: 110 } },
        }),
      );
      expect(result.map((d) => d.path)).toEqual([
        "/election/rules/qualifyPercent",
        "/election/rules/runoff",
        "/election/transfers/party_b",
      ]);
    });

    it("wants second-round questions last and only in a two-round election", () => {
      const result = validate((f) => {
        toTwoRound()(f);
        file(f, "side/questions.json")[0].round = 2;
      });
      expect(result.map((d) => [d.code, d.path])).toEqual([
        ["question-invalid", "/1/round"],
      ]);
      const proportional = validate((f) => {
        file(f, "side/questions.json").at(-1).round = 2;
      });
      expect(proportional.map((d) => d.message)).toEqual([
        "second-round questions need a two-round-mixed election",
      ]);
    });

    it("reports two-round rules and shares that would create votes", () => {
      const result = validate((f) => {
        toTwoRound({
          rules: {
            secondRoundTurnoutFactor: 2,
            firstRoundTurnoutPercent: 101,
            minFinalists: 2.5,
          },
          transfers: { party_b: { party_x: 20 } },
        })(f);
        electionConfig(f).parties.push({
          id: "joint",
          name: "Joint",
          color: "#000",
          jointOf: { party_a: 75, party_b: 75 },
        });
      });
      expect(result.map((d) => d.path)).toEqual([
        "/election/rules/secondRoundTurnoutFactor",
        "/election/rules/firstRoundTurnoutPercent",
        "/election/rules/minFinalists",
        expect.stringMatching(/^\/parties\/\d+\/jointOf$/),
        "/election/transfers/party_b/party_x",
      ]);
    });

    it("accepts a mayoral election without parliamentary seat fields", () => {
      expect(validate(toMayoral)).toEqual([]);
    });

    it("does not require a mayoral side id to be a ballot entry", () => {
      const result = validate((f) => {
        toMayoral(f);
        const config = electionConfig(f);
        config.parties = config.parties.filter(
          (p: { id: string }) => p.id !== "party_a",
        );
        file(f, "side/effects.json")[0].answers = [
          {
            id: "A",
            effects: [{ type: "uniform-swing", params: { candidate_a: 1 } }],
          },
          { id: "B", effects: [] },
        ];
        file(f, "side/effects.json")[1].answers[0].effects = [];
        delete file(f, "side/effects.json")[1].answers[0].conditionalEffects;
        file(f, "side/strategies.json")[0].rewards[0].effects = [];
        file(f, "candidates.json").forEach(
          (row: { partok: Record<string, number> }) => {
            row.partok = { candidate_a: 1, party_b: 1 };
          },
        );
      });
      expect(result).toEqual([]);
    });

    it("requires every mayoral candidate to be on the ballot", () => {
      const result = validate((f) => {
        toMayoral(f);
        electionConfig(f).parties.pop();
      });
      expect(result).toEqual([
        expect.objectContaining({
          code: "mayoral-candidate-not-on-ballot",
          path: "/playableSides/0/mainCandidates",
        }),
      ]);
    });

    it("still requires seat fields when the type is omitted", () => {
      const result = validate((f) => {
        delete electionConfig(f).listSeats;
      });
      expect(result).toEqual([
        expect.objectContaining({
          code: "election-config-invalid",
          path: "/listSeats",
        }),
      ]);
    });

    it("rejects an unknown election type", () => {
      const result = validate((f) => {
        electionConfig(f).election = { type: "presidential" };
      });
      expect(result).toEqual([
        expect.objectContaining({
          code: "election-config-invalid",
          path: "/election/type",
        }),
      ]);
    });

    it("rejects an election that is not an object", () => {
      const result = validate((f) => {
        electionConfig(f).election = "mayoral";
      });
      expect(result).toEqual([
        expect.objectContaining({
          code: "election-config-invalid",
          path: "/election",
        }),
      ]);
    });

    it("rejects an unknown result rule", () => {
      const result = validate((f) => {
        toMayoral(f);
        electionConfig(f).election.resultRule = "runoff";
      });
      expect(result).toEqual([
        expect.objectContaining({
          code: "election-config-invalid",
          path: "/election/resultRule",
        }),
      ]);
    });

    it("warns when a parliamentary election sets a result rule", () => {
      const result = validate((f) => {
        electionConfig(f).election = {
          type: "parliamentary",
          resultRule: "plurality",
        };
      });
      expect(codes(result)).toEqual(["warning:result-rule-ignored"]);
    });
  });

  describe("newspaper", () => {
    const withNewspaper =
      (newspaper: unknown, gameMode = "strategic") =>
      (f: Files) => {
        const files = file(f, "manifest.json").files;
        files.politicalConfig = "political.json";
        files.newspaper = "newspaper.json";
        f["political.json"] = { gameMode };
        f["newspaper.json"] = newspaper;
      };
    const paper = { id: "nephang", name: "NÉPHANG", logo: "/images/logo.png" };
    const item = (id: string, extra: object = {}) => ({
      id,
      headline: "Cím",
      lead: "Bevezető",
      ...extra,
    });

    it("accepts a valid newspaper", () => {
      expect(
        validate(
          withNewspaper({
            cadence: { minTurns: 2, maxTurns: 3 },
            papers: [paper],
            items: [
              item("a", { paper: "nephang", image: "/images/win.png" }),
              item("b", {
                priority: "pinned",
                when: { type: "turn", min: 4 },
              }),
            ],
          }),
        ),
      ).toEqual([]);
    });

    it("reports invalid papers and items", () => {
      const result = validate(
        withNewspaper({
          cadence: { minTurns: 3, maxTurns: 2 },
          papers: [paper, { id: "nephang", name: "", logo: "/nope.png" }],
          items: [
            item("a", { paper: "esti", weight: -1 }),
            item("a", { image: "/nope.jpg", priority: "first" }),
            item("c", { when: { type: "event-triggered", eventId: "nope" } }),
          ],
        }),
      );
      expect(codes(result)).toEqual([
        "error:newspaper-invalid",
        "error:newspaper-invalid",
        "error:newspaper-invalid",
        "error:asset-missing",
        "error:newspaper-invalid",
        "error:newspaper-invalid",
        "error:newspaper-invalid",
        "error:asset-missing",
        "error:newspaper-invalid",
        "error:unknown-event",
      ]);
    });

    it("warns when the campaign is not in strategic mode", () => {
      expect(
        codes(
          validate(withNewspaper({ papers: [paper], items: [] }, "classic")),
        ),
      ).toEqual(["warning:newspaper-unused"]);
    });
  });

  describe("political config", () => {
    const withPolitical = (config: unknown) => (f: Files) => {
      file(f, "manifest.json").files.politicalConfig = "political.json";
      f["political.json"] = config;
    };

    it("accepts a known game mode", () => {
      expect(validate(withPolitical({ gameMode: "strategic" }))).toEqual([]);
    });

    it("checks a political config that belongs to one candidate", () => {
      const withSide = (config: unknown) => (f: Files) => {
        file(
          f,
          "manifest.json",
        ).files.playableSides.party_a.candidate_a.politicalConfig =
          "side/political.json";
        f["side/political.json"] = config;
      };
      expect(validate(withSide({ gameMode: "strategic" }))).toEqual([]);
      expect(
        validate(withSide({ gameMode: "arcade" })).map((d) => [d.code, d.file]),
      ).toEqual([["game-mode-invalid", "side/political.json"]]);
    });

    it("reports an unknown game mode", () => {
      expect(codes(validate(withPolitical({ gameMode: "grand" })))).toEqual([
        "error:game-mode-invalid",
      ]);
    });

    it("accepts a side playable in both modes", () => {
      expect(
        validate(withPolitical({ gameModes: ["classic", "strategic"] })),
      ).toEqual([]);
    });

    it("reports an empty or unknown mode list", () => {
      expect(codes(validate(withPolitical({ gameModes: [] })))).toEqual([
        "error:game-mode-invalid",
      ]);
      expect(
        codes(validate(withPolitical({ gameModes: ["classic", "grand"] }))),
      ).toEqual(["error:game-mode-invalid"]);
      expect(
        codes(
          validate(
            withPolitical({
              gameModes: ["classic", "strategic"],
              gameMode: "grand",
            }),
          ),
        ),
      ).toEqual(["error:game-mode-invalid"]);
    });

    it("checks gameModes on questions, effects, conditionalEffects and campaign events", () => {
      expect(
        codes(
          validate((f) => {
            file(f, "side/questions.json")[0].gameModes = ["arcade"];
            file(f, "side/effects.json")[0].answers[0].effects[0].gameModes =
              [];
            file(f, "side/effects.json")[1].answers[0].conditionalEffects = [
              {
                if: [{ questionId: "q1", answerId: "A" }],
                mode: "merge",
                effects: [],
                gameModes: ["arcade"],
              },
            ];
            file(f, "manifest.json").files.campaignEvents = "events.json";
            f["events.json"] = [
              {
                id: "ev1",
                gameModes: ["arcade"],
                conditions: [
                  {
                    if: { type: "turn", min: 1 },
                    effects: [
                      {
                        type: "unknown-event-effect",
                        gameModes: ["arcade"],
                      },
                    ],
                  },
                ],
              },
            ];
          }),
        ),
      ).toEqual([
        "error:game-mode-invalid",
        "error:game-mode-invalid",
        "error:game-mode-invalid",
        "error:game-mode-invalid",
        "error:game-mode-invalid",
        "error:effect-type-unknown",
      ]);
    });

    const focus = (id: string, extra: object = {}) => ({
      id,
      title: id,
      summary: "Rövid",
      description: "Hosszú",
      ...extra,
    });

    it("accepts focuses whose conditions point to known references", () => {
      expect(
        validate(
          withPolitical({
            gameMode: "strategic",
            focuses: [
              focus("with"),
              focus("without", {
                completeWhen: { type: "focus-selected", focusId: "with" },
              }),
            ],
          }),
        ),
      ).toEqual([]);
    });

    it("reports invalid focuses", () => {
      const result = validate(
        withPolitical({
          gameMode: "strategic",
          focuses: [
            focus("with"),
            focus("with", { summary: "" }),
            focus("other", {
              failWhen: { type: "event-triggered", eventId: "nope" },
            }),
          ],
        }),
      );
      expect(codes(result)).toEqual([
        "error:focus-invalid",
        "error:focus-duplicate",
        "error:unknown-event",
      ]);
    });

    it("checks the focus tree", () => {
      const focuses = ["a", "b", "c", "d"].map((id) => focus(id));
      expect(
        validate(
          withPolitical({
            gameMode: "strategic",
            focuses,
            focusBranches: [
              { id: "first", focuses: ["a", "b"], requiredBeforeTurn: 2 },
              {
                id: "second",
                requires: "a",
                focuses: ["c", "d"],
                availableFromTurn: 3,
                requiredBeforeTurn: 4,
              },
            ],
          }),
        ),
      ).toEqual([]);
      const result = validate(
        withPolitical({
          gameMode: "strategic",
          focuses: [...focuses, focus("e", { excludes: ["a"] })],
          focusSelection: { requiredBeforeTurn: 1 },
          focusBranches: [
            { id: "first", focuses: ["a", "nope"], requires: "c" },
            {
              id: "first",
              focuses: ["a"],
              availableFromTurn: 4,
              requiredBeforeTurn: 2,
            },
          ],
        }),
      );
      expect(result.map((d) => `${d.severity}:${d.path}`)).toEqual([
        "error:/focusSelection",
        "error:/focusBranches/0/focuses/1",
        "error:/focusBranches/0/requires",
        "error:/focusBranches/1/id",
        "error:/focusBranches/1/focuses",
        "error:/focusBranches/1/requiredBeforeTurn",
        "warning:/focusBranches",
        "warning:/focusBranches",
        "warning:/focusBranches",
        "warning:/focusBranches",
        "error:/focuses/4/excludes",
      ]);
      expect(
        validate(
          withPolitical({
            gameMode: "strategic",
            focuses,
            focusBranches: [
              {
                id: "first",
                focuses: ["a", "b"],
                availableFromTurn: 2,
                requiredBeforeTurn: 2,
              },
            ],
          }),
        ).map((d) => `${d.severity}:${d.path}`),
      ).toContain("error:/focusBranches/0/requiredBeforeTurn");
    });

    it("accepts coalition partners and epilogues", () => {
      expect(
        validate(
          withPolitical({
            gameMode: "strategic",
            coalition: {
              partners: [
                {
                  partyId: "party_b",
                  acceptWhen: {
                    type: "answer-selected",
                    questionId: "q1",
                    answerId: "A",
                  },
                  acceptReason: "Igen",
                  rejectReason: "Nem",
                },
              ],
            },
            epilogues: [
              {
                id: "won",
                title: "Kormány",
                body: "",
                outcomes: ["coalition"],
              },
            ],
          }),
        ),
      ).toEqual([]);
    });

    it("reports invalid coalition partners and epilogues", () => {
      const partner = { acceptReason: "Igen", rejectReason: "Nem" };
      const result = validate(
        withPolitical({
          gameMode: "strategic",
          coalition: {
            partners: [
              { ...partner, partyId: "nobody" },
              { ...partner, partyId: "party_b" },
              { ...partner, partyId: "party_b" },
              { partyId: "party_a" },
            ],
          },
          epilogues: [
            { id: "a", title: "A", body: "", outcomes: ["victory"] },
            { id: "a", title: "B", body: "" },
            {
              id: "c",
              title: "C",
              body: "",
              when: { type: "event-triggered", eventId: "nope" },
            },
          ],
        }),
      );
      expect(codes(result)).toEqual([
        "error:unknown-party",
        "error:coalition-duplicate",
        "error:coalition-invalid",
        "error:epilogue-invalid",
        "error:epilogue-duplicate",
        "error:unknown-event",
      ]);
    });

    it("checks the strong coalition partner limit", () => {
      const partners = [
        { partyId: "party_b", acceptReason: "Igen", rejectReason: "Nem" },
      ];
      const check = (maxStrongPartners: unknown) =>
        codes(
          validate(
            withPolitical({
              gameMode: "strategic",
              coalition: { partners, maxStrongPartners },
            }),
          ),
        );
      expect(check(2)).toEqual([]);
      expect(check(0)).toEqual(["error:coalition-invalid"]);
      expect(check(1.5)).toEqual(["error:coalition-invalid"]);
    });

    it("checks conditional coalition weights", () => {
      const check = (weightWhen: unknown) =>
        codes(
          validate(
            withPolitical({
              gameMode: "strategic",
              coalition: {
                partners: [
                  {
                    partyId: "party_b",
                    acceptReason: "Igen",
                    rejectReason: "Nem",
                    weightWhen,
                  },
                ],
              },
            }),
          ),
        );
      const when = { type: "turn", min: 1 };
      expect(check([{ when, weight: 1 }])).toEqual([]);
      expect(check({ when, weight: 1 })).toEqual(["error:coalition-invalid"]);
      expect(check([{ when, weight: 0 }])).toEqual(["error:coalition-invalid"]);
    });

    it("checks relation bargaining bonuses", () => {
      const check = (relation: object) =>
        codes(validate(withPolitical(relationConfig(relation))));
      expect(check({ partyId: "party_b", bargaining: { good: 30 } })).toEqual(
        [],
      );
      expect(check({ partyId: "ghost" })).toEqual(["error:unknown-party"]);
      expect(check({ bargaining: { good: 30 } })).toEqual([
        "error:relation-invalid",
      ]);
      expect(check({ partyId: "party_b", bargaining: { angry: 30 } })).toEqual([
        "error:relation-invalid",
      ]);
    });

    it("checks relation pacts", () => {
      const check = (relation: object) =>
        codes(validate(withPolitical(relationConfig(relation))));
      expect(
        check({
          partyId: "party_b",
          pact: { against: "party_a", when: { type: "turn", min: 1 } },
        }),
      ).toEqual([]);
      expect(
        check({ partyId: "party_b", pact: { against: "party_b" } }),
      ).toEqual(["error:relation-invalid"]);
      expect(check({ pact: { against: "party_a" } })).toEqual([
        "error:relation-invalid",
      ]);
    });

    const relationConfig = (relation: object) => ({
      gameMode: "strategic",
      relationGroups: [{ id: "party", title: "Párton belül" }],
      relations: [
        {
          id: "kadar_wing",
          name: "Kádár-szárny",
          groupId: "party",
          tone: "calm",
          label: "Kivár",
          description: "Még nem döntöttek.",
          ...relation,
        },
      ],
    });

    it("accepts relations and an event that changes one", () => {
      expect(
        validate((f) => {
          withPolitical(relationConfig({}))(f);
          file(f, "manifest.json").files.campaignEvents = "events.json";
          f["events.json"] = [
            {
              id: "ultimatum",
              conditions: [
                {
                  if: { type: "turn", min: 6 },
                  effects: [
                    {
                      type: "set-relation",
                      relationId: "kadar_wing",
                      tone: "tense",
                      label: "Feszült",
                      description: "Szembehelyezkednek.",
                    },
                  ],
                },
              ],
              announcement: {
                title: "Kádár ultimátuma",
                body: "Kongresszust követel.",
                icon: "megaphone-fill",
                major: true,
              },
            },
          ];
        }),
      ).toEqual([]);
    });

    it("reports invalid relations and changes to unknown relations", () => {
      const result = validate((f) => {
        withPolitical(relationConfig({ groupId: "nope", tone: "angry" }))(f);
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "e",
            conditions: [
              {
                if: { type: "turn", min: 1 },
                effects: [
                  {
                    type: "set-relation",
                    relationId: "ghost",
                    tone: "good",
                    label: "",
                    description: "x",
                  },
                ],
              },
            ],
          },
        ];
      });
      expect(codes(result)).toEqual([
        "error:unknown-relation",
        "error:relation-invalid",
        "error:unknown-relation-group",
        "error:relation-invalid",
      ]);
    });

    it("accepts a shift and tone labels, and reports bad ones", () => {
      const events = (effect: object) => (f: Record<string, unknown>) => {
        file(f as never, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "e",
            conditions: [{ if: { type: "turn", min: 1 }, effects: [effect] }],
          },
        ];
      };
      const labels = {
        good: "Támogat",
        calm: "Kivár",
        tense: "Elégedetlen",
        bad: "Ellenséges",
      };
      expect(
        validate((f) => {
          withPolitical(relationConfig({ labels }))(f);
          events({
            type: "shift-relation",
            relationId: "kadar_wing",
            steps: -2,
            description: "Bírálnak.",
          })(f);
        }),
      ).toEqual([]);

      const result = validate((f) => {
        withPolitical(
          relationConfig({ labels: { good: "Támogat", angry: "x" } }),
        )(f);
        events({
          type: "shift-relation",
          relationId: "ghost",
          steps: 0.5,
          description: "",
        })(f);
      });
      expect(codes(result)).toEqual([
        "error:unknown-relation",
        "error:relation-invalid",
        "error:relation-invalid",
        "error:relation-invalid",
      ]);
      expect(
        codes(
          validate((f) => {
            withPolitical(relationConfig({ labels: { good: "Támogat" } }))(f);
          }),
        ),
      ).toEqual(["warning:relation-labels-incomplete"]);
    });

    it("accepts meters, their changes and conditions, and reports bad ones", () => {
      const war = {
        id: "war",
        title: "Esély a háborúra",
        description: "A válság végén sorsolás dönt.",
      };
      const withEvent =
        (effects: object[], condition: object) => (f: Files) => {
          file(f, "manifest.json").files.campaignEvents = "events.json";
          f["events.json"] = [
            { id: "e", conditions: [{ if: condition, effects }] },
          ];
        };
      expect(
        validate((f) => {
          withPolitical({ gameMode: "strategic", meters: [war] })(f);
          withEvent(
            [
              { type: "set-meter", meterId: "war", value: 60 },
              { type: "shift-meter", meterId: "war", delta: -15 },
              { type: "resolve-meter", meterId: "war" },
            ],
            { type: "meter", meterId: "war", min: 50, outcome: "open" },
          )(f);
        }),
      ).toEqual([]);

      expect(
        codes(
          validate((f) => {
            withPolitical({
              gameMode: "strategic",
              meters: [war, { ...war, min: 100 }],
            })(f);
            withEvent(
              [
                { type: "shift-meter", meterId: "peace", delta: 0 },
                { type: "set-meter", meterId: "war" },
              ],
              { type: "meter", meterId: "war", outcome: "boom" },
            )(f);
          }),
        ),
      ).toEqual([
        "error:condition-invalid",
        "error:unknown-meter",
        "error:meter-invalid",
        "error:meter-invalid",
        "error:meter-invalid",
        "error:meter-invalid",
      ]);
    });

    it("checks actions and conditions on their options", () => {
      const option = (id: string) => ({
        id,
        title: id,
        caption: "c",
        description: "d",
        imageUri: "/images/win.png",
        opponent: { name: "Deák Ferenc", partyId: "party_b" },
        tone: "even",
      });
      const political = (action: object) => ({
        gameMode: "strategic",
        focuses: [{ id: "f", title: "f", summary: "f", description: "f" }],
        actions: [
          {
            id: "rush",
            title: "Merre?",
            afterFocus: "f",
            options: [option("a"), option("b")],
            ...action,
          },
        ],
      });
      const withEvent = (condition: object) => (f: Files) => {
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "e",
            conditions: [
              {
                if: condition,
                effects: [{ type: "uniform-swing", params: { party_a: 1 } }],
              },
            ],
          },
        ];
      };
      expect(
        validate((f) => {
          withPolitical(
            political({
              options: [
                {
                  ...option("a"),
                  toneWhen: [{ when: { type: "turn", min: 1 }, tone: "good" }],
                },
                option("b"),
              ],
            }),
          )(f);
          withEvent({
            type: "action-selected",
            actionId: "rush",
            optionId: "a",
          })(f);
        }),
      ).toEqual([]);
      expect(
        codes(
          validate((f) => {
            withPolitical(
              political({
                afterFocus: "x",
                options: [
                  option("a"),
                  {
                    ...option("a"),
                    imageUri: "/images/nope.png",
                    tone: "great",
                    toneWhen: [{ when: { type: "nope" }, tone: "good" }],
                    opponent: { name: "", partyId: "nobody" },
                  },
                ],
              }),
            )(f);
            withEvent({
              type: "action-selected",
              actionId: "rush",
              optionId: "c",
            })(f);
          }),
        ),
      ).toEqual([
        "error:unknown-action",
        "error:action-invalid",
        "error:action-invalid",
        "error:asset-missing",
        "error:action-invalid",
        "error:condition-type-unknown",
        "error:action-invalid",
        "error:action-invalid",
      ]);
    });

    it("checks races, their shifts and conditions", () => {
      const candidate = (id: string, extra = {}) => ({
        id,
        name: id,
        partyId: "party_a",
        support: { party_a: 1 },
        ...extra,
      });
      const race = (extra = {}) => ({
        id: "president",
        title: "Elnökválasztás",
        description: "d",
        candidates: [candidate("me", { player: true }), candidate("rival")],
        ...extra,
      });
      const withEvent =
        (effects: object[], condition: object) => (f: Files) => {
          file(f, "manifest.json").files.campaignEvents = "events.json";
          f["events.json"] = [
            { id: "e", conditions: [{ if: condition, effects }] },
          ];
        };
      expect(
        validate((f) => {
          withPolitical({ gameMode: "strategic", races: [race()] })(f);
          withEvent(
            [
              {
                type: "shift-race",
                raceId: "president",
                candidateId: "rival",
                delta: 4,
              },
            ],
            { type: "race", raceId: "president", outcome: "won" },
          )(f);
        }),
      ).toEqual([]);
      expect(
        codes(
          validate((f) => {
            withPolitical({
              gameMode: "strategic",
              races: [
                race({
                  candidates: [
                    candidate("me"),
                    candidate("rival", { support: { nobody: -1 } }),
                  ],
                }),
              ],
            })(f);
            withEvent(
              [
                {
                  type: "shift-race",
                  raceId: "senate",
                  candidateId: "me",
                  delta: 1,
                },
                {
                  type: "shift-race",
                  raceId: "president",
                  candidateId: "ghost",
                  delta: "x",
                },
              ],
              { type: "race", raceId: "president", outcome: "tie" },
            )(f);
          }),
        ),
      ).toEqual([
        "error:condition-invalid",
        "error:unknown-race",
        "error:unknown-race",
        "error:race-invalid",
        "error:race-invalid",
        "error:race-invalid",
        "error:race-invalid",
      ]);
    });

    it("checks early endings and county status changes", () => {
      const withEffects = (effects: object[]) => (f: Files) => {
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          { id: "e", conditions: [{ if: { type: "turn", min: 1 }, effects }] },
        ];
                file(f, "side/end.json").earlyEndings = {
                    war: {
                        title: "War",
                        subtitle: "No election",
                        description: "Ended early",
                        imageUri: "/images/win.png",
                    },
                };
      };
      expect(
        validate(
          withEffects([
            { type: "set-county-status", megyekods: [1], status: "seceded" },
            { type: "end-campaign", endingId: "war" },
          ]),
        ),
      ).toEqual([]);
      expect(
        codes(
          validate(
            withEffects([
              { type: "set-county-status", megyekods: [9], status: "gone" },
              { type: "set-county-status", megyekods: [] },
              { type: "end-campaign" },
                            { type: "end-campaign", endingId: "missing_ending" },
            ]),
          ),
        ),
            ).toEqual(Array(6).fill("error:effect-invalid"));
    });

    it("checks branches that wait for a completed focus", () => {
      const tree = (branch: object) => ({
        gameMode: "strategic",
        focuses: ["a", "b", "c", "d"].map((id) => ({
          id,
          title: id,
          summary: id,
          description: id,
        })),
        focusBranches: [
          { id: "first", focuses: ["a", "b"] },
          { id: "second", focuses: ["c", "d"], ...branch },
        ],
      });
      expect(
        validate(
          withPolitical(tree({ requires: "a", requiresCompleted: true })),
        ),
      ).toEqual([]);
      expect(
        codes(validate(withPolitical(tree({ requiresCompleted: true })))),
      ).toEqual(["error:focus-branch-invalid"]);
    });

    it("reports a config that is not an object", () => {
      expect(codes(validate(withPolitical([])))).toEqual([
        "error:political-config-invalid",
      ]);
    });
  });

  describe("campaign events", () => {
    const withdrawal = () => ({
      id: "withdrawal",
      label: "Withdrawal",
      once: true,
      priority: 100,
      conditions: [
        {
          if: {
            and: [
              { type: "turn", min: 1, max: 2 },
              {
                type: "candidate-support",
                candidateId: "party_b",
                operator: "<",
                value: 0.3,
              },
              { type: "answer-selected", questionId: "q1", answerId: "A" },
            ],
          },
          effects: [{ type: "uniform-swing", params: { party_a: 1 } }],
        },
      ],
      announcement: { title: "Visszalép", body: "A mezőny megváltozott." },
    });

    const withEvents = (events: unknown) => (f: Files) => {
      file(f, "manifest.json").files.campaignEvents = "events.json";
      f["events.json"] = events;
    };

    it("accepts a valid events file", () => {
      expect(validate(withEvents([withdrawal()]))).toEqual([]);
    });

    it("checks an events file that belongs to one candidate", () => {
      const withSideEvents = (events: unknown) => (f: Files) => {
        file(
          f,
          "manifest.json",
        ).files.playableSides.party_a.candidate_a.campaignEvents =
          "side/events.json";
        f["side/events.json"] = events;
      };
      expect(validate(withSideEvents([withdrawal()]))).toEqual([]);
      const event = withdrawal();
      event.conditions[0].if = {
        type: "event-triggered",
        eventId: "nope",
      } as never;
      expect(
        validate(withSideEvents([event])).map((d) => [d.code, d.file]),
      ).toEqual([["unknown-event", "side/events.json"]]);
    });

    it("checks the shared political config against every inheriting side", () => {
      const result = validate((f) => {
        withEvents([withdrawal()])(f);
        file(f, "manifest.json").files.politicalConfig = "political.json";
        f["political.json"] = {
          gameMode: "strategic",
          coalition: {
            partners: [
              {
                partyId: "party_b",
                acceptWhen: {
                  type: "event-triggered",
                  eventId: withdrawal().id,
                },
                acceptReason: "Igen",
                rejectReason: "Nem",
              },
            ],
          },
        };
        file(
          f,
          "manifest.json",
        ).files.playableSides.party_a.candidate_a.campaignEvents =
          "side/events.json";
        f["side/events.json"] = [];
      });
      expect(result.map((d) => [d.code, d.file])).toEqual([
        ["unknown-event", "political.json"],
      ]);
    });

    it("checks side questions against the events that side runs", () => {
      const seesGlobalEvent = (f: Files) => {
        withEvents([withdrawal()])(f);
        file(f, "side/questions.json")[1].visibleIf = {
          type: "event-triggered",
          eventId: withdrawal().id,
        };
      };
      expect(validate(seesGlobalEvent)).toEqual([]);
      const result = validate((f) => {
        seesGlobalEvent(f);
        file(
          f,
          "manifest.json",
        ).files.playableSides.party_a.candidate_a.campaignEvents =
          "side/events.json";
        f["side/events.json"] = [];
      });
      expect(result.map((d) => [d.code, d.file])).toEqual([
        ["unknown-event", "side/questions.json"],
      ]);
    });

    it("reports a missing events file", () => {
      const result = validate((f) => {
        file(f, "manifest.json").files.campaignEvents = "events.json";
      });
      expect(codes(result)).toEqual(["error:file-missing"]);
    });

    it("reports invalid references inside event conditions", () => {
      const event = withdrawal();
      event.conditions[0].if = {
        and: [
          { type: "answer-selected", questionId: "q9", answerId: "A" },
          {
            type: "candidate-support",
            candidateId: "party_x",
            operator: "<",
            value: 0.3,
          },
          { not: { type: "event-triggered", eventId: "nope" } },
        ],
      } as never;

      const result = validate(withEvents([event]));

      expect(result.map((d) => `${d.code}@${d.path}`)).toEqual([
        "unknown-question@/0/conditions/0/if/and/0/questionId",
        "unknown-candidate@/0/conditions/0/if/and/1/candidateId",
        "unknown-event@/0/conditions/0/if/and/2/not/eventId",
      ]);
      expect(result.every((d) => d.file === "events.json")).toBe(true);
    });

    it("reports structural event errors", () => {
      const duplicate = withdrawal();
      const badOnce = { ...withdrawal(), id: "bad_once", once: "yes" };
      const noBranches = { ...withdrawal(), id: "empty", conditions: [] };
      const badAnnouncement = {
        ...withdrawal(),
        id: "announce",
        announcement: { title: "Only title" },
      };
      const badEffect = withdrawal();
      badEffect.id = "bad_effect";
      badEffect.conditions[0].effects = [{ type: "teleport" }] as never;

      const result = validate(
        withEvents([
          withdrawal(),
          duplicate,
          badOnce,
          noBranches,
          badAnnouncement,
          badEffect,
        ]),
      );

      expect(result.map((d) => `${d.code}@${d.path}`)).toEqual([
        "duplicate-id@/1/id",
        "event-invalid@/2/once",
        "event-invalid@/3/conditions",
        "event-invalid@/4/announcement",
        "effect-type-unknown@/5/conditions/0/effects/0",
      ]);
    });

    it("rejects a file that is not an array", () => {
      expect(codes(validate(withEvents({})))).toEqual(["error:events-invalid"]);
    });
  });

  describe("split-party event effect", () => {
    const issues = (effect: object, dormant: unknown = true) =>
      validate((f: Files) => {
        file(f, "election_config.json").parties.push({
          id: "splinter",
          name: "Splinter",
          color: "#222",
          dormant,
        });
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "split",
            conditions: [{ if: { type: "turn", min: 1 }, effects: [effect] }],
          },
        ];
      }).map((d) => `${d.code}@${d.path}`);

    const split = (patch: object = {}) => ({
      type: "split-party",
      partyId: "splinter",
      from: { party_a: 0.3 },
      fromByMegye: { "1": { party_a: 0.5, party_b: 0.1 } },
      ...patch,
    });

    it("accepts a split into a dormant party", () => {
      expect(issues(split())).toEqual([]);
    });

    it("requires the new party to be dormant", () => {
      expect(issues(split(), false)).toEqual([
        "split-party-invalid@/0/conditions/0/effects/0/partyId",
      ]);
    });

    it("checks the sources and shares", () => {
      expect(
        issues(
          split({
            from: { splinter: 0.2, party_a: 2 },
            fromByMegye: { x: {} },
          }),
        ),
      ).toEqual([
        "unknown-candidate@/0/conditions/0/effects/0/from/splinter",
        "effect-invalid@/0/conditions/0/effects/0/from/party_a",
        "effect-invalid@/0/conditions/0/effects/0/fromByMegye/x",
        "effect-invalid@/0/conditions/0/effects/0/fromByMegye/x",
      ]);
    });

    it("rejects a non-boolean dormant flag", () => {
      expect(issues(split(), "yes")).toEqual([
        expect.stringMatching(
          /^election-config-invalid@\/parties\/\d+\/dormant$/,
        ),
        "split-party-invalid@/0/conditions/0/effects/0/partyId",
      ]);
    });
  });

  describe("replace-player-candidate event effect", () => {
    const issues = (
      candidateId: string,
      extra?: Partial<{
        perSide: boolean;
        gameModes: unknown;
      }>,
    ) =>
      validate((f: Files) => {
        const election = file(f, "election_config.json");
        election.playableSides[0].mainCandidates.push({
          id: "candidate_a_alt",
          label: "A Alt",
        });
        election.playableSides.push({
          id: "party_b",
          label: "B",
          mainCandidates: [{ id: "candidate_b", label: "B" }],
          playableCandidates: ["candidate_b"],
        });
        election.electionAssets.push({
          id: "party_b",
          party_logo: "/images/logo.png",
        });
        file(f, "manifest.json").files.playableSides.party_b = {
          candidate_b: {
            questions: "side/questions.json",
            answerEffect: "side/effects.json",
            campaignStrategies: "side/strategies.json",
            advisorFeedback: "side/feedback.json",
            endResults: "side/end.json",
          },
        };
        const effect = {
          type: "replace-player-candidate",
          candidateId,
          ...(extra?.gameModes !== undefined && { gameModes: extra.gameModes }),
        };
        const events = [
          {
            id: "swap",
            conditions: [{ if: { type: "turn", min: 1 }, effects: [effect] }],
          },
        ];
        if (extra?.perSide) {
          file(
            f,
            "manifest.json",
          ).files.playableSides.party_a.candidate_a.campaignEvents =
            "side/events.json";
          f["side/events.json"] = events;
        } else {
          file(f, "manifest.json").files.campaignEvents = "events.json";
          f["events.json"] = events;
        }
      }).map((d) => `${d.code}@${d.path}`);

    it("accepts a non-playable main candidate of a playable side", () => {
      expect(issues("candidate_a_alt")).toEqual([]);
      expect(issues("candidate_a_alt", { perSide: true })).toEqual([]);
    });

    it("rejects another side's main candidate in a per-side event file", () => {
      expect(issues("candidate_b", { perSide: true })).toEqual([
        "unknown-candidate@/0/conditions/0/effects/0/candidateId",
      ]);
    });

    it("rejects an unknown candidate", () => {
      expect(issues("nobody")).toEqual([
        "unknown-candidate@/0/conditions/0/effects/0/candidateId",
      ]);
    });

    it("rejects invalid gameModes on replace-player-candidate", () => {
      expect(issues("candidate_a_alt", { gameModes: ["invalid"] })).toEqual([
        "game-mode-invalid@/0/conditions/0/effects/0/gameModes",
      ]);
    });
  });

  describe("set-slogan event effect", () => {
    const issues = (slogan: unknown, gameModes?: unknown) =>
      validate((f: Files) => {
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "slogan_swap",
            conditions: [
              {
                if: { type: "turn", min: 1 },
                effects: [
                  {
                    type: "set-slogan",
                    slogan,
                    ...(gameModes !== undefined && { gameModes }),
                  },
                ],
              },
            ],
          },
        ];
      }).map((d) => `${d.code}@${d.path}`);

    it("accepts an existing public image path", () => {
      expect(issues("/images/win.png")).toEqual([]);
    });

    it("rejects empty or non-string slogan values", () => {
      expect(issues("")).toEqual([
        "effect-invalid@/0/conditions/0/effects/0/slogan",
      ]);
      expect(issues(42)).toEqual([
        "effect-invalid@/0/conditions/0/effects/0/slogan",
      ]);
    });

    it("rejects a missing public image file", () => {
      expect(issues("/images/missing-slogan.webp")).toEqual([
        "asset-missing@/0/conditions/0/effects/0/slogan",
      ]);
    });

    it("rejects invalid gameModes on set-slogan", () => {
      expect(issues("/images/win.png", ["invalid"])).toEqual([
        "game-mode-invalid@/0/conditions/0/effects/0/gameModes",
      ]);
    });
  });

  describe("withdraw-candidate event effect", () => {
    const withdraw = (patch: object = {}) => ({
      type: "withdraw-candidate",
      candidateId: "party_b",
      endorsedCandidateId: "party_a",
      redistribution: { party_a: 0.9, _abstain: 0.1 },
      ...patch,
    });

    const setup =
      (
        effect: object,
        mayoral = true,
        condition: object = { type: "turn", min: 1 },
      ) =>
      (f: Files) => {
        if (mayoral) {
          const config = file(f, "election_config.json");
          config.election = { type: "mayoral" };
          config.parties.push({ id: "candidate_a", name: "A", color: "#111" });
        }
        file(f, "manifest.json").files.campaignEvents = "events.json";
        f["events.json"] = [
          {
            id: "withdrawal",
            conditions: [{ if: condition, effects: [effect] }],
          },
        ];
      };

    const issues = (effect: object, mayoral = true, condition?: object) =>
      validate(setup(effect, mayoral, condition)).map(
        (d) => `${d.code}@${d.path}`,
      );

    it("accepts a withdrawal in a mayoral election", () => {
      expect(issues(withdraw())).toEqual([]);
    });

    it("is only supported in mayoral elections", () => {
      expect(issues(withdraw(), false)).toEqual([
        "withdraw-not-supported@/0/conditions/0/effects/0",
      ]);
    });

    it("refuses to withdraw a playable candidate", () => {
      expect(issues(withdraw({ candidateId: "candidate_a" }))).toEqual([
        "withdraw-playable-candidate@/0/conditions/0/effects/0/candidateId",
      ]);
    });

    it("accepts a playable candidate when the branch excludes the player", () => {
      expect(
        issues(withdraw({ candidateId: "candidate_a" }), true, {
          and: [
            { type: "turn", min: 1 },
            { not: { type: "player-candidate", candidateId: "candidate_a" } },
          ],
        }),
      ).toEqual([]);
    });

    it("still refuses when the branch excludes another player", () => {
      expect(
        issues(withdraw({ candidateId: "candidate_a" }), true, {
          not: { type: "player-candidate", candidateId: "party_b" },
        }),
      ).toEqual([
        "withdraw-playable-candidate@/0/conditions/0/effects/0/candidateId",
      ]);
    });

    it("does not count an exclusion inside an or branch", () => {
      expect(
        issues(withdraw({ candidateId: "candidate_a" }), true, {
          or: [
            { type: "turn", min: 1 },
            { not: { type: "player-candidate", candidateId: "candidate_a" } },
          ],
        }),
      ).toEqual([
        "withdraw-playable-candidate@/0/conditions/0/effects/0/candidateId",
      ]);
    });

    it("validates candidate references", () => {
      expect(
        issues(
          withdraw({
            candidateId: "nobody",
            endorsedCandidateId: "nobody_else",
            redistribution: { party_a: 0.5, ghost: 0.5 },
          }),
        ),
      ).toEqual([
        "unknown-candidate@/0/conditions/0/effects/0/candidateId",
        "unknown-candidate@/0/conditions/0/effects/0/endorsedCandidateId",
        "unknown-candidate@/0/conditions/0/effects/0/redistribution/ghost",
      ]);
      expect(
        issues(withdraw({ redistribution: { party_b: 0.5, party_a: 0.5 } })),
      ).toEqual([
        "unknown-candidate@/0/conditions/0/effects/0/redistribution/party_b",
      ]);
    });

    it("requires shares between 0 and 1 that add up to 1", () => {
      expect(
        issues(withdraw({ redistribution: { party_a: 0.8, _abstain: 0.1 } })),
      ).toEqual([
        "redistribution-sum@/0/conditions/0/effects/0/redistribution",
      ]);
      expect(
        issues(withdraw({ redistribution: { party_a: 1.2, _abstain: -0.2 } })),
      ).toEqual([
        "effect-invalid@/0/conditions/0/effects/0/redistribution/party_a",
        "effect-invalid@/0/conditions/0/effects/0/redistribution/_abstain",
        "redistribution-sum@/0/conditions/0/effects/0/redistribution",
      ]);
      expect(issues(withdraw({ redistribution: {} }))).toEqual([
        "effect-invalid@/0/conditions/0/effects/0/redistribution",
      ]);
    });

    it("validates the reason", () => {
      expect(issues(withdraw({ reason: "illness" }))).toEqual([
        "effect-invalid@/0/conditions/0/effects/0/reason",
      ]);
    });

    it("is not accepted as an answer effect", () => {
      const result = validate((f) => {
        effects(f)[0].answers[0].effects = [withdraw()];
      });
      expect(codes(result)).toEqual(["error:effect-type-unknown"]);
    });
  });

  describe("conditional questions", () => {
    const questionsFile = (f: Files) => file(f, "side/questions.json");
    const mayoral = (f: Files) => {
      const config = file(f, "election_config.json");
      config.election = { type: "mayoral" };
      config.parties.push({ id: "candidate_a", name: "A", color: "#111" });
    };
    const branch = (id: string, status: "active" | "inactive") => ({
      id,
      question: "?",
      possibleAnswers: [{ id: "A", label: "a" }],
      visibleIf: {
        type: "candidate-status",
        candidateId: "party_b",
        status,
      },
    });
    const issues = (mutate: (f: Files) => void) =>
      validate(mutate).map((d) => `${d.severity}:${d.code}@${d.path}`);
    const addQuestions = (
      f: Files,
      ...added: (Record<string, unknown> & { id: string })[]
    ) => {
      questionsFile(f).push(...added);
      effects(f).push(
        ...added.map(({ id }) => ({
          id,
          answers: [
            {
              id: "A",
              effects: [{ type: "uniform-swing", params: { party_a: 1 } }],
            },
          ],
        })),
      );
    };

    it("accepts a balanced branch", () => {
      expect(
        issues((f) => {
          mayoral(f);
          addQuestions(
            f,
            branch("q3", "active"),
            branch("q3_after", "inactive"),
          );
        }),
      ).toEqual([]);
    });

    it("warns when a branch does not replace every skipped question", () => {
      const result = validate((f) => {
        mayoral(f);
        addQuestions(
          f,
          branch("q3", "active"),
          branch("q4", "active"),
          branch("q3_after", "inactive"),
        );
      });

      expect(result).toEqual([
        expect.objectContaining({
          severity: "warning",
          code: "question-count-differs",
          file: "side/questions.json",
        }),
      ]);
      expect(result[0].message).toContain(
        "4 (all active), 3 (party_b inactive)",
      );
    });

    it("checks branch question counts separately per game mode", () => {
      expect(
        validate((f) => {
          mayoral(f);
          addQuestions(
            f,
            { ...branch("q3_classic", "active"), gameModes: ["classic"] },
            {
              ...branch("q3_classic_after", "inactive"),
              gameModes: ["classic"],
            },
            { ...branch("q3_strategic", "active"), gameModes: ["strategic"] },
            {
              ...branch("q3_strategic_after", "inactive"),
              gameModes: ["strategic"],
            },
          );
        }),
      ).toEqual([]);

      const imbalanced = validate((f) => {
        mayoral(f);
        addQuestions(
          f,
          { ...branch("q3_classic", "active"), gameModes: ["classic"] },
          {
            ...branch("q3_strategic_after", "inactive"),
            gameModes: ["strategic"],
          },
        );
      });
      expect(
        imbalanced.filter((d) => d.code === "question-count-differs"),
      ).toHaveLength(2);
    });

    it("skips the count check when branches depend on answers", () => {
      expect(
        issues((f) => {
          mayoral(f);
          addQuestions(f, branch("q3", "active"), {
            ...branch("q4", "inactive"),
            visibleIf: {
              type: "answer-selected",
              questionId: "q1",
              answerId: "A",
            },
          });
        }),
      ).toEqual([]);
    });

    it("reports invalid references in visibleIf", () => {
      expect(
        issues((f) => {
          questionsFile(f)[1].visibleIf = {
            or: [
              { type: "answer-selected", questionId: "q9", answerId: "A" },
              { type: "event-triggered", eventId: "missing" },
            ],
          };
        }),
      ).toEqual([
        "error:unknown-question@/1/visibleIf/or/0/questionId",
        "error:unknown-event@/1/visibleIf/or/1/eventId",
      ]);
    });

    it("accepts events declared in the campaign events file", () => {
      expect(
        issues((f) => {
          file(f, "manifest.json").files.campaignEvents = "events.json";
          f["events.json"] = [
            {
              id: "withdrawal",
              conditions: [{ if: { type: "turn", min: 1 }, effects: [] }],
            },
          ];
          questionsFile(f)[1].visibleIf = {
            type: "event-triggered",
            eventId: "withdrawal",
          };
        }),
      ).toEqual([]);
    });

    it("validates requires and blocks", () => {
      expect(
        issues((f) => {
          questionsFile(f)[1].requires = [{ questionId: "q1", answerId: "Z" }];
          questionsFile(f)[0].blocks = [{ questionId: "q2", answerId: "A" }];
        }),
      ).toEqual([
        "warning:condition-not-yet-answered@/0/blocks/0",
        "error:unknown-answer@/1/requires/0/answerId",
      ]);
    });
  });

  describe("issues", () => {
    const withIssues = (issues: unknown, effect?: unknown) => (f: Files) => {
      file(f, "manifest.json").files.issues = "issues.json";
      f["issues.json"] = issues;
      if (effect) {
        effects(f)[0].answers[0].effects = [effect];
      }
    };
    const issue = {
      id: "rev",
      name: "Forradalom",
      areas: { "1": { strength: 2, opinion: 1 } },
      positions: { party_a: 1, party_b: -1 },
    };
    const stance = (params: object) => ({ type: "issue-stance", params });

    it("accepts issues and an answer that moves one", () => {
      expect(
        validate(withIssues([issue], stance({ issueId: "rev", shift: -1 }))),
      ).toEqual([]);
    });

    it("reports an unknown issue in an effect", () => {
      expect(
        codes(
          validate(withIssues([issue], stance({ issueId: "x", shift: 1 }))),
        ),
      ).toEqual(["error:unknown-issue"]);
    });

    it("reports a stance with both shift and position", () => {
      expect(
        codes(
          validate(
            withIssues(
              [issue],
              stance({ issueId: "rev", shift: 1, position: 2 }),
            ),
          ),
        ),
      ).toEqual(["error:effect-params-invalid"]);
    });

    it("reports unknown areas, out-of-range values and parties", () => {
      const result = validate(
        withIssues([
          {
            ...issue,
            areas: {
              "9": { strength: 1, opinion: 0 },
              "1": { strength: 5, opinion: 0 },
            },
            positions: { party_a: 3, nobody: 0 },
          },
        ]),
      );
      expect(result.map((d) => d.path)).toEqual([
        "/0/areas/1",
        "/0/areas/9",
        "/0/positions/party_a",
        "/0/positions/nobody",
      ]);
    });
  });
});
