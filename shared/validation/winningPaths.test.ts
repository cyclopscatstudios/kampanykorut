import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { format } from "prettier";
import { describe, expect, it } from "vitest";
import {
  describeGovernments,
  expectedFocusStatus,
  FOCUS_TIMINGS,
  improveLine,
  isWinning,
  loadSide,
  renderWinningPaths,
  winningPathsDir,
  type WinningPathsFile,
} from "./winningPaths";

const update = Boolean(process.env.UPDATE_WINNING_PATHS);

const files = readdirSync(winningPathsDir)
  .filter((f) => f.endsWith(".json"))
  .map((name) => ({ name, file: join(winningPathsDir, name) }));

describe.each(files)("winning paths $name", ({ file }) => {
  const fixture: WinningPathsFile = JSON.parse(readFileSync(file, "utf8"));
  const summary = file.replace(/\.json$/, ".md");

  const renderSummary = () =>
    format(renderWinningPaths(fixture), { parser: "markdown" });

  it.skipIf(update)("matches its summary", async () => {
    expect(readFileSync(summary, "utf8")).toBe(await renderSummary());
  });
  const sides = [...new Set(fixture.lines.map((l) => l.side))];

  describe.each(sides)("%s", (sideId) => {
    const lines = fixture.lines.filter((l) => l.side === sideId);

    it.skipIf(update).each(lines)(
      "$name",
      (line) => {
        const side = loadSide(fixture.campaign, sideId, fixture.gameMode);
        for (const timing of FOCUS_TIMINGS) {
          const result = side.playLine(line, timing);

          expect(result.missingAnswers, timing).toEqual([]);
          expect(result.focuses, timing).toEqual(
            line.focuses.map((id) => ({
              id,
              status: expectedFocusStatus(id, line),
            })),
          );
          expect(describeGovernments(result.governments), timing).toEqual(
            describeGovernments(line.governments),
          );
          if (line.event) {
            expect(result.events, timing).toContain(line.event);
          }
          if (line.strategy) {
            expect(
              result.strategyMatches[line.strategy],
              timing,
            ).toBeGreaterThanOrEqual(side.strategyTarget(line.strategy));
          }
        }
      },
      60000,
    );

    it.runIf(update)(
      "refreshes the fixture",
      async () => {
        const side = loadSide(fixture.campaign, sideId, fixture.gameMode);
        const lost: string[] = [];
        for (const line of lines) {
          const strategy = line.strategy
            ? { id: line.strategy, target: side.strategyTarget(line.strategy) }
            : undefined;
          const current = side.playLine(line);
          const result = isWinning(current, line.focuses, strategy, line)
            ? current
            : improveLine(
                side,
                line.focuses,
                line.answers,
                6,
                line.strategy,
                line,
              );
          const late = side.playLine(
            { focuses: line.focuses, answers: result.answers },
            "late",
          );
          if (
            !isWinning(result, line.focuses, strategy, line) ||
            !isWinning(late, line.focuses, strategy, line)
          ) {
            lost.push(line.name);
            continue;
          }
          line.answers = result.answers;
          line.governments = result.governments;
        }
        writeFileSync(
          file,
          await format(JSON.stringify(fixture), { parser: "json" }),
        );
        writeFileSync(summary, await renderSummary());
        expect(lost).toEqual([]);
      },
      3600000,
    );
  });
});
