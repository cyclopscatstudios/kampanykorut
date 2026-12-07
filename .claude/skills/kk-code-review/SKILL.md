---
name: kk-code-review
description: >-
  Review Kampánykörút changes since a fixed point (defaults to `dev...HEAD`, or
  a user-supplied commit, branch, tag, or working tree) along two separate axes:
  Standards (Kampánykörút architecture, invariants, conventions, and code
  smells) and Spec (does the code match the originating `tech-plan/`, doc, or
  issue?). Runs both reviews in parallel sub-agents and reports them side by
  side. Use when reviewing a branch, PR, commit range, or WIP diff.
---

# Kampánykörút Code Review

Two-axis review of the diff between a fixed point and `HEAD` (or working tree when requested):

- **Standards:** Does the code conform to Kampánykörút's architecture, invariants, documented rules, and smell baseline?
- **Spec:** Does the code faithfully implement the originating `tech-plan/`, spec doc, or issue?

Run both axes as **parallel sub-agents with fresh contexts** so neither pollutes the other, then present their reports side by side without merging or reranking findings.

## Process

### 1. Pin the diff and inspect changed paths

- If the user specified a base ref (commit SHA, branch, tag, `HEAD~3`, etc.), use `<base>...HEAD`.
- If omitted, default to `dev...HEAD` (the repo's integration branch).
- Confirm the ref resolves (`git rev-parse --verify <base>`) and inspect:
  - `git log <base>..HEAD --oneline`
  - `git diff --name-only <base>...HEAD`
  - `git status --short` (check for uncommitted changes)
- If `<base>...HEAD` is empty:
  - If the working tree has changes, review `git diff HEAD` (plus untracked files) and note that the review covers uncommitted work.
  - Otherwise stop and report an empty diff — do not spawn sub-agents.
- If both committed changes and uncommitted changes exist, review `<base>...HEAD` and note in the header that uncommitted files were excluded unless the user asked to include them.

### 2. Route changed paths to relevant standards

Read [references/kampanykorut-rules.md](./references/kampanykorut-rules.md) and select **only** the rule sections and repo docs relevant to the changed files:

| Changed path pattern                                                             | Repo docs to include                                  | Rule sections to include                           |
| -------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------- |
| Always                                                                           | `.ai/AGENTS.md`, `PRODUCT.md`                         | CI Skip List, General Rules, Fowler Smell Baseline |
| `shared/domain/**`, `shared/types/**`                                            | —                                                     | Domain & Invariants                                |
| `apps/kampanykorut/src/components/**`, `shared/ui/**`, `**/*.css`                | `apps/kampanykorut/DESIGN.md`                         | UI, Mobile Layout & i18n                           |
| `apps/kampanykorut/src/logic/**`, `apps/kampanykorut/src/di/**`, `**/*.test.ts*` | —                                                     | State, Persistence, DI & Tests                     |
| `apps/kampanykorut/public/campaigns/**`, `shared/validation/**`                  | `apps/kampanykorut/CAMPAIGN.md`                       | Campaign Data & Balance                            |
| `apps/campaign-api/**`                                                           | `apps/campaign-api/README.md`                         | Campaign API                                       |
| `**/posthog/**`, `**/sentry*`, `**/legal/**`, `**/analytics*`                    | `apps/kampanykorut/src/logic/infra/posthog/events.ts` | Privacy & Analytics                                |

### 3. Locate the originating spec

Search in this order:

1. A path, PR, or issue reference passed by the user.
2. Matching file in `tech-plan/*.md` or `docs/*.md` (both are gitignored and exist only locally; match by branch name, feature keywords, or touched files).
3. Issue/PR references in `git log <base>..HEAD --oneline` (fetch with `gh issue view` / `gh pr view` if `gh` is available and authenticated).
4. If nothing is found, ask the user once if there is a spec/plan. If there is none (or the user asked for an autonomous review), skip the Spec sub-agent and note `Spec: N/A (no spec provided)` in the final report.

### 4. Spawn both sub-agents in parallel

Launch both read-only sub-agents in the same turn so they run concurrently.

**Standards sub-agent prompt must include:**

- The exact diff command (`git diff <base>...HEAD` or `git diff HEAD`), changed file list, and commit list.
- The selected repo doc paths from step 2.
- The **relevant sections** copied verbatim from `references/kampanykorut-rules.md` (including the CI Skip List and Fowler Smell Baseline — the sub-agent has no other access to them).
- The brief:
  > Inspect the full diff and touched files as needed. Report findings grouped by severity: `Blocker` (invariant/layer/privacy/security/data-loss violations), `Should fix` (documented repo rule breaches, test leaks, mobile overflow risks, missing i18n), and `Nit / Smell` (Fowler smells — always judgement calls; repo rules override them). Skip everything in the CI Skip List. For every finding cite `file:line`, the rule or smell name, and a one-sentence fix. End with `Verdict: PASS` (zero Blockers and zero Should fix) or `Verdict: FAIL`. Stay under 450 words.

**Spec sub-agent prompt must include:**

- The exact diff command, changed file list, and commit list.
- The spec file path (and fetched issue/PR text if applicable).
- The brief:
  > Compare the diff against the spec (especially numbered `AC-1..N` acceptance criteria and any `Eltérések a tervtől` notes). Report: (a) missing or partial requirements (`Blocker`), (b) implemented requirements that look incorrect (`Blocker` or `Should fix`), (c) unrequested behavior / scope creep (`Should fix`), and (d) intentional divergences not yet recorded in the tech-plan (`Nit`). Quote the spec line or AC ID for each finding and cite `file:line`. End with `Verdict: PASS` or `Verdict: FAIL`. Stay under 400 words.

### 5. Aggregate side by side

Present the two reports under `## Standards` and `## Spec` headings, verbatim or lightly cleaned for readability. Do **not** merge findings or pick a single cross-axis winner — a change can pass Standards while failing Spec, or vice versa.

Close with a compact summary block:

- **Diff scope:** `<base>...HEAD` (N commits, M files) + detected layers
- **Standards:** `PASS` / `FAIL` — counts by severity + worst Standards issue (if any)
- **Spec:** `PASS` / `FAIL` / `N/A` — counts by severity + worst Spec issue (if any)
- **Suggested local checks** (only for touched workspaces, e.g. `yarn test`, `yarn validate:campaigns`, `yarn test:api`, `yarn test-ct`)
