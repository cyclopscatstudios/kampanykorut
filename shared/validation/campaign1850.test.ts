import {
  buildActionOverview,
  buildFinalOutcome,
  buildMeterViews,
  buildRaceRegions,
  buildRaceViews,
} from "@shared/domain";
import type { CampaignState, HistoryItem } from "@shared/types";
import { loadSide } from "./winningPaths";

const side = loadSide(
  "1850_kossuth",
  "fuggetlensegi/kossuth_lajos",
  "strategic",
);

interface RunOptions {
  focuses: string[];
  actions?: string[];
  answers?: Record<string, string>;
  onTurn?: (questionId: string, state: CampaignState) => void;
}

function runCampaign({
  focuses,
  actions = [],
  answers = {},
  onTurn,
}: RunOptions) {
  const seenQuestions: string[] = [];
  const snapshots = new Map<string, CampaignState>();
  let finalState: CampaignState | undefined;
  const history: HistoryItem[] = [];

  const result = side.play(
    focuses,
    (questionId, options, state) => {
      seenQuestions.push(questionId);
      snapshots.set(questionId, state);
      onTurn?.(questionId, state);
      const picked = answers[questionId];
      const answerId = picked && options.includes(picked) ? picked : options[0];
      history.push({ questionId, answerId } as HistoryItem);
      finalState = state;
      return answerId;
    },
    actions,
  );

  return { result, seenQuestions, snapshots, history, finalState };
}

describe("1850 Kossuth campaign spec invariants (T01–T15)", () => {
  it("T01: V3 skips Görgei's request and does not trigger Vajdaság secession even under N1", () => {
    const { seenQuestions, snapshots, result } = runCampaign({
      focuses: [
        "kiterjesztett_valasztojog",
        "egy_nemzet_egy_nyelv",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
    });
    expect(snapshots.get("gyozelem_ara")?.decisionCount).toBe(24);
    expect(seenQuestions).toHaveLength(24);
    expect(seenQuestions).not.toContain("gorgei_kerese");
    expect(seenQuestions).toContain("honvedek_nevjegyzeke");
    expect(result.events).not.toContain("karlocai_hatarozat");
  });

  it("T02: V1+N1 offers Görgei mediation, V2+N1 omits it and strengthens Deák more", () => {
    const v1 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "egy_nemzet_egy_nyelv",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: { gyozelem_ara: "B", gorgei_kerese: "A", vajdasag_gorgei: "D" },
    });
    const v2 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "egy_nemzet_egy_nyelv",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: { gyozelem_ara: "B", gorgei_kerese: "C", vajdasag: "D" },
    });
    expect(v1.result.events).toContain("karlocai_hatarozat");
    expect(v2.result.events).toContain("karlocai_hatarozat");
    expect(v1.seenQuestions).toContain("vajdasag_gorgei");
    expect(v2.seenQuestions).not.toContain("vajdasag_gorgei");
    expect(v2.seenQuestions).toContain("vajdasag");

    const deakV1 =
      v1.snapshots.get("vajdasag_gorgei")?.results?.percentages
        ?.partyListResults?.bekepart ?? 0;
    const deakV2 =
      v2.snapshots.get("vajdasag")?.results?.percentages?.partyListResults
        ?.bekepart ?? 0;
    expect(deakV2).toBeGreaterThan(deakV1);
  });

  it("T03: V3+N2 strengthens Deák more than V1+N2", () => {
    const v1 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: { gyozelem_ara: "B", gorgei_kerese: "A" },
    });
    const v3 = runCampaign({
      focuses: [
        "kiterjesztett_valasztojog",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: { gyozelem_ara: "B" },
    });
    const deakV1 =
      v1.snapshots.get("petofi_koztarsasag")?.results?.percentages
        ?.partyListResults?.bekepart ?? 0;
    const deakV3 =
      v3.snapshots.get("petofi_koztarsasag")?.results?.percentages
        ?.partyListResults?.bekepart ?? 0;
    expect(deakV3).toBeGreaterThan(deakV1);
  });

  it("T04: Monarchy skips Vilmos's letter and averts the war risk meter to 0%", () => {
    const { result, snapshots } = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: { gyozelem_ara: "B", petofi_tiltakozik: "B" },
    });
    expect(result.events).not.toContain("vilmos_levele");
    const turn0 = snapshots.get("gyozelem_ara")!;
    expect(buildMeterViews(turn0, side.config)[0]?.value).toBe(30);
    expect(buildActionOverview(turn0, side.config)).toEqual({
      hasActions: true,
    });
    const late = snapshots.get("zarobeszed")!;
    expect(late.politicalDashboard?.meters?.haborus_esely).toMatchObject({
      value: 0,
      outcome: "miss",
    });
        expect(late.politicalDashboard?.relations?.becs?.tone).toBe("good");
    expect(buildActionOverview(late, side.config).chosen).toMatchObject({
      actionId: "nemzet_kiralya",
      optionId: "batthyany_kiraly",
    });
  });

  it("T05: Standalone D1 omits Deák's Paris mission in D2 and D2 non-Deák choices add 0 war relief", () => {
    const { seenQuestions, snapshots } = runCampaign({
      focuses: [
        "kiterjesztett_valasztojog",
        "cassandra_torveny",
        "koztarsasag",
        "parlamentaris",
      ],
      actions: ["ketkamaras"],
      answers: {
        gyozelem_ara: "B",
        kozos_fellepes: "B",
        francia_kapcsolat: "A",
        nemzet_valasza: "B",
      },
    });
    expect(seenQuestions).not.toContain("francia_kapcsolat_deak");
    expect(seenQuestions).toContain("francia_kapcsolat");
    // V3 (60) + N2 (-10) = 50 -> D1 B (0) = 50 -> D2 A (0) = 50
    const beforeD3 =
      snapshots.get("nemzet_valasza")?.politicalDashboard?.meters?.haborus_esely
        ?.value;
    expect(beforeD3).toBe(50);
  });

  it("T06: V2+N1 unresolved secession reaches 100% but three good decisions guarantee 0% peace", () => {
    const { snapshots, result } = runCampaign({
      focuses: [
        "regi_torvenyek",
        "egy_nemzet_egy_nyelv",
        "koztarsasag",
        "prezidencialis",
      ],
      actions: ["eros_elnok"],
      answers: {
        gyozelem_ara: "B",
        gorgei_kerese: "C",
        vajdasag: "D",
        kozos_fellepes: "A",
        francia_kapcsolat_deak: "A",
        nemzet_valasza: "A",
      },
    });
    const atD1 =
      snapshots.get("kozos_fellepes")?.politicalDashboard?.meters?.haborus_esely
        ?.value;
    expect(atD1).toBe(100);
        expect(
            snapshots.get("kozos_fellepes")?.politicalDashboard?.relations?.becs
                ?.tone,
        ).toBe("bad");
    expect(result.events).toContain("tokeletes_diplomacia");
    expect(result.events).not.toContain("masodik_szabadsagharc");
    const afterCrisis =
      snapshots.get("zarobeszed")?.politicalDashboard?.meters?.haborus_esely;
        expect(
            snapshots.get("zarobeszed")?.politicalDashboard?.relations?.becs?.tone,
        ).toBe("good");
    expect(afterCrisis?.value).toBe(0);
    expect(afterCrisis?.outcome).toBe("miss");
  });

  it("T10: R3 cenki_level branches on N1 vs N2, and R4 ki_hozta_a_beket appears after D2/D3 only when Deák went to Paris", () => {
    const r3N1 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "egy_nemzet_egy_nyelv",
        "koztarsasag",
        "parlamentaris",
      ],
      actions: ["egykamaras"],
      answers: {
        gyozelem_ara: "B",
        kozos_fellepes: "A",
        francia_kapcsolat_deak: "A",
        nemzet_valasza: "A",
      },
    });
    expect(r3N1.seenQuestions).toContain("cenki_level_delvidek");
    expect(r3N1.seenQuestions).not.toContain("cenki_level");

    const r4WithDeak = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "koztarsasag",
        "parlamentaris",
      ],
      actions: ["ketkamaras"],
      answers: {
        gyozelem_ara: "B",
        kozos_fellepes: "A",
        francia_kapcsolat_deak: "A",
        nemzet_valasza: "A",
      },
    });
    expect(r4WithDeak.seenQuestions).toContain("ki_hozta_a_beket");
    expect(
      r4WithDeak.seenQuestions.indexOf("ki_hozta_a_beket"),
    ).toBeGreaterThan(r4WithDeak.seenQuestions.indexOf("nemzet_valasza"));

    const r4NoDeak = runCampaign({
      focuses: [
        "kiterjesztett_valasztojog",
        "cassandra_torveny",
        "koztarsasag",
        "parlamentaris",
      ],
      actions: ["ketkamaras"],
      answers: {
        gyozelem_ara: "B",
        kozos_fellepes: "B",
        francia_kapcsolat: "A",
        nemzet_valasza: "C",
      },
    });
    if (r4NoDeak.seenQuestions.includes("zarobeszed")) {
      expect(r4NoDeak.seenQuestions).toContain("felsohaz_vitaja");
      expect(r4NoDeak.seenQuestions).not.toContain("ki_hozta_a_beket");
    }
  });

  it("T11: Petőfi splits into Radikális Párt ONLY in M1, never in M2 or M4", () => {
    const monarchAnswers = { petofi_tiltakozik: "B" };
    const m1 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["kossuth_kiraly"],
      answers: monarchAnswers,
    });
    const m2 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "nemzeti_dinasztia",
      ],
      actions: ["batthyany_kiraly"],
      answers: monarchAnswers,
    });
    const m4 = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "europai_dinasztia",
      ],
      actions: ["habsburg_istvan"],
      answers: monarchAnswers,
    });
    expect(m1.result.seats.radikalis ?? 0).toBeGreaterThan(0);
    expect(m2.result.seats.radikalis ?? 0).toBe(0);
    expect(m4.result.seats.radikalis ?? 0).toBe(0);
    expect(m4.result.seats.honved ?? 0).toBeGreaterThan(0);
  });

  it("Action-triggered splits and presidential race are already active before Q15, and seceded regions show grey in buildRaceRegions", () => {
    const run = runCampaign({
      focuses: [
        "regi_torvenyek",
        "egy_nemzet_egy_nyelv",
        "koztarsasag",
        "prezidencialis",
      ],
      actions: ["eros_elnok"],
      answers: {
        gyozelem_ara: "B",
        gorgei_kerese: "C",
        vajdasag: "D",
        kozos_fellepes: "A",
        francia_kapcsolat_deak: "A",
        nemzet_valasza: "A",
      },
    });
    const atQ15 = run.snapshots.get("gorgei_jelolt")!;
    expect(atQ15.candidates?.honved?.status).toBe("active");
    expect(
      atQ15.politicalDashboard?.races?.elnokvalasztas?.shares,
    ).toBeDefined();
    const proKossuthPoll = buildRaceViews(atQ15, side.config, {
      fuggetlensegi: 0.55,
      honved: 0.15,
      bekepart: 0.15,
      konzervativ: 0.1,
      nemzetisegi: 0.05,
    })[0];
    const proGorgeiPoll = buildRaceViews(atQ15, side.config, {
      fuggetlensegi: 0.25,
      honved: 0.45,
      bekepart: 0.15,
      konzervativ: 0.1,
      nemzetisegi: 0.05,
    })[0];
    expect(proKossuthPoll.playerShare).toBeGreaterThan(50);
    expect(proGorgeiPoll.playerShare).toBeLessThan(50);

    const endSnapshot = run.snapshots.get("zarobeszed")!;
    const raceRegions = buildRaceRegions(
      endSnapshot,
      side.config,
      "elnokvalasztas",
    );
    const seceded = raceRegions.filter((r) => r.seceded);
    expect(seceded.length).toBe(2);

    const outcome = buildFinalOutcome(endSnapshot, side.config, run.history);
    expect(outcome?.epilogue?.id).not.toBe("haboru_utan");
  });

  it("T12: Coburg Ágost evaluates Q22 relation changes before deciding, and fires at most once", () => {
    const accepted = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "europai_dinasztia",
      ],
      actions: ["coburg_agost"],
      answers: {
        gyozelem_ara: "B",
        petofi_tiltakozik: "B",
        agost_levele: "A",
        deak_engedmenyek: "A",
        garanciak: "A",
        herceg_valasza: "A",
      },
    });
    expect(accepted.result.events).toContain("coburg_elfogad");
    expect(accepted.result.events).not.toContain("coburg_elutasit");
    expect(
      accepted.result.events.filter((id) => id === "coburg_elfogad"),
    ).toHaveLength(1);
  });

  it("T13 & T14: M4 Habsburg István always creates Honvéd Párt even after V1, blocks solo Kossuth government without Deák pact, and allows coalition with pact", () => {
    const noPact = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "europai_dinasztia",
      ],
      actions: ["habsburg_istvan"],
      answers: {
        gyozelem_ara: "B",
        gorgei_kerese: "A",
        petofi_tiltakozik: "B",
        deak_ajanlata: "C",
      },
    });
    expect(noPact.result.seats.honved ?? 0).toBeGreaterThan(0);
    expect(noPact.result.governments).toEqual([]);

    const withPact = runCampaign({
      focuses: [
        "regi_torvenyek",
        "cassandra_torveny",
        "alkotmanyos_monarchia",
        "europai_dinasztia",
      ],
      actions: ["habsburg_istvan"],
      answers: {
        gyozelem_ara: "B",
        gorgei_kerese: "A",
        petofi_tiltakozik: "B",
        deak_ajanlata: "A",
      },
    });
    expect(withPact.result.seats.honved ?? 0).toBeGreaterThan(0);
    expect(
      withPact.result.governments.some((g) => g.partners.includes("bekepart")),
    ).toBe(true);
  });

    it("T16: 5-branch focus pacing spreads focuses across the full 24 turns and evaluates multi-signal relation conditions", () => {
        // Antagonizing the aristocracy at Lánchíd (C) + steamrolling the counties (A)
        // pushes arisztokracia to "bad" and fails kiterjesztett_valasztojog on turn 4,
        // applying its failEffects immediately.
        const failedF1 = runCampaign({
            focuses: [
                "kiterjesztett_valasztojog",
                "cassandra_torveny",
                "alkotmanyos_monarchia",
                "nemzeti_dinasztia",
                "nep_mozgositasa",
            ],
            actions: ["batthyany_kiraly"],
            answers: {
                lanchid: "C",
                konzervativ_tiltakozas: "A",
                petofi_tiltakozik: "B",
                sajtoszabadsag: "C",
            },
        });
        expect(failedF1.seenQuestions).toHaveLength(24);
        expect(failedF1.seenQuestions.indexOf("cenzus_vita")).toBe(-1);
        expect(failedF1.seenQuestions.indexOf("konzervativ_tiltakozas")).toBe(3);
        expect(failedF1.seenQuestions.indexOf("sajtoszabadsag")).toBe(19);
        expect(
            failedF1.snapshots.get("hivatali_nyelv") ??
            failedF1.snapshots.get("kisebbsegi_torveny"),
        ).toBeDefined();
        expect(
            failedF1.snapshots.get("kisebbsegi_torveny")?.politicalDashboard
                ?.focusOutcomes?.kiterjesztett_valasztojog,
        ).toBe("failed");
        expect(
            failedF1.snapshots.get("kisebbsegi_torveny")?.politicalDashboard
                ?.appliedFailEffectFocusIds,
        ).toContain("kiterjesztett_valasztojog");
        // Banning the press on turn 20 fails nep_mozgositasa immediately before turn 24.
        expect(
            failedF1.snapshots.get("utolso_korut")?.politicalDashboard?.focusOutcomes
                ?.nep_mozgositasa,
        ).toBe("failed");

        // Clean run completes all 5 focuses including the 5th finale fork.
        const clean = runCampaign({
            focuses: [
                "kiterjesztett_valasztojog",
                "cassandra_torveny",
                "alkotmanyos_monarchia",
                "nemzeti_dinasztia",
                "mersekelt_osszefogas",
            ],
            actions: ["batthyany_kiraly"],
            answers: {
                lanchid: "A",
                konzervativ_tiltakozas: "B",
                petofi_tiltakozik: "B",
                sajtoszabadsag: "A",
                zarobeszed: "D",
            },
        });
        expect(clean.seenQuestions).toHaveLength(24);
        expect(clean.result.focuses).toEqual([
            { id: "kiterjesztett_valasztojog", status: "completed" },
            { id: "cassandra_torveny", status: "completed" },
            { id: "alkotmanyos_monarchia", status: "completed" },
            { id: "nemzeti_dinasztia", status: "completed" },
            { id: "mersekelt_osszefogas", status: "completed" },
        ]);
    });
});
