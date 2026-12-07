---
name: tech-plan
description: >-
  Create or update an implementation-ready technical plan for Kampánykörút
  changes, grounded in the real codebase, monorepo boundaries, domain
  invariants, and phased test strategy. Outputs the plan in Hungarian under
  `tech-plan/<kebab-case-name>.md`. Use when planning a feature, refactor,
  migration, schema change, or architecture decision before writing code.
---

# Kampánykörút Technical Plan

Produce a concise, concrete technical plan grounded in the actual codebase — never speculate about file paths, APIs, or state flows without reading them first.

- **Instructions language:** English (this skill).
- **Output language:** **Hungarian** (unless the user explicitly asks for English).
- **Output location:** `tech-plan/<kebab-case-name>.md` (create or update the file once the user confirms any open product/architecture questions, or present the draft directly if the user asked for discussion first).

## Workflow

### 1. Ground yourself in the repo

Before proposing any design, inspect the real code and read only the docs relevant to the request:

- **Always read:** `.ai/AGENTS.md` (layer boundaries, DI, testing rules) and `PRODUCT.md` (product principles, non-partisanship, privacy).
- **Read when touched:**
  - UI / styling / layout → `apps/kampanykorut/DESIGN.md`
  - Campaign JSON format or validator → `apps/kampanykorut/CAMPAIGN.md`, `apps/kampanykorut/schema-changelog.md`, `shared/validation/campaignValidator.ts`
  - Backend endpoints / persistence / GitHub integration → `apps/campaign-api/README.md`
  - Analytics / privacy → `apps/kampanykorut/src/logic/infra/posthog/events.ts`, `apps/kampanykorut/legal/`
- **Inspect affected code paths directly:** list real files, types, hooks, singletons, and callers that will change. Do not invent paths.

### 2. Clarify scope and decisions (short loop)

If key product or architectural choices are ambiguous, ask **at most 3–5 concise questions** (with a recommended default for each) before writing the plan. Skip this step when the user already specified all decisions or asked for a first-pass proposal.

### 3. Run the Kampánykörút design checklist

Check every applicable dimension and address the relevant ones explicitly in the plan (skip sections that genuinely do not apply):

1. **Monorepo workspace scope**
   - Identify every affected workspace: `shared/`, `apps/kampanykorut/`, `apps/campaign-api/`, `apps/campaign-maker/`, `apps/campaign-mcp/`.
   - Remember: `shared/` cannot import from `apps/` (enforced by ESLint). `apps/campaign-api/` has its own CI (`campaign-api.yml`) and Docker image.
2. **Data-driven first**
   - Can a new campaign behavior be expressed via campaign JSON (`manifest.json` + typed config) instead of hardcoded campaign-specific branches?
   - If campaign JSON schema changes: plan updates to `shared/types/`, `shared/validation/campaignValidator.ts`, `apps/kampanykorut/schema-changelog.md`, `apps/kampanykorut/CAMPAIGN.md`, and check impact on `campaign-maker` and `campaign-mcp`.
3. **Layer boundaries & domain invariants**
   - Pure deterministic logic goes in `shared/domain/` (zero React imports, zero I/O, no `Date.now()` / `Math.random()`).
   - Verify whether vote preservation ($\sum = 1.0$), mass conservation, $\sum \Delta \approx 0$, or two-round/compensation math is affected.
   - Orchestration/persistence/DI goes in `apps/kampanykorut/src/logic/application/`, derived UI state in `logic/view/`, and `components/` holds presentation only.
4. **State, persistence & hydration**
   - Respect the memory-first sync read + background IndexedDB (Dexie) write architecture (`logic/infra/db.ts`, `logic/infra/sessionStore.ts`, `StateEngine`, `StateHandler`).
   - Account for `ensureHydrated()` in route loaders, `flush()` before full page reloads, `localStorage` vs. IDB split, and backwards-compatible migration of existing player saves without data loss on error.
5. **DI, React & mobile UX**
   - Note any new or modified `tsyringe` `@singleton()` services and `apps/kampanykorut/src/di/container.ts` wiring.
   - For UI changes: check mobile (`< md`) layout constraints (no unguarded fixed pixel widths `w-[Npx]` or broken `h-full` flex chains), `React.memo` / render stability, and `DESIGN.md` tokens.
   - For user-facing text: cover both HU and EN translations (`apps/kampanykorut/src/logic/langs/`).
6. **Backend (`apps/campaign-api`)**
   - Fastify 5 + TypeBox route schemas + Zod env config + `@fastify/rate-limit` + RFC 9457 `application/problem+json` error responses + `sanitize-html` for untrusted HTML/Markdown.
   - Remember `reflect-metadata` import order when using `shared/domain` (`tsup` + `@swc/core`).
7. **Privacy, analytics & non-partisanship**
   - Never send answer text, political preference, or `localStorage` contents to PostHog, Sentry, or `campaign-api`.
   - New PostHog events require typed definitions in `events.ts` and checking whether `apps/kampanykorut/legal/privacy_hu.md` / `privacy_en.md` needs updating.
   - Gameplay/content/UI changes must treat every playable side even-handedly.

### 4. Write the plan using the template

Read [references/template.md](./references/template.md) and write the plan to `tech-plan/<kebab-case-name>.md` in **Hungarian**.

Key quality rules:

- **Traceable acceptance criteria:** Write concrete, testable criteria numbered `AC-1`, `AC-2`, ... so the `code-review` skill can verify the implementation 1:1 against the plan.
- **Small, shippable phases:** Split multi-part work into phases (`A`, `B`, `C`, ...) with explicit risk and verification commands (`yarn test`, `yarn validate:campaigns`, `yarn test:api`, `yarn test-ct`, `yarn playwright`, Playwright viewport measurements).
- **Exact paths and symbols:** Cite real files, types, and functions verified in step 1.
- **No filler:** Omit template subsections that do not apply rather than writing "nem releváns" boilerplate everywhere.
- **Living document rule:** When updating an existing plan after implementation diverged, add or update an `Eltérések a tervtől` callout near the top (matching `tech-plan/indexeddb-migracio.md`) instead of silently leaving stale assumptions.

### 5. Self-check before finishing

Verify that:

- Every file path and symbol mentioned in the plan exists (or is explicitly marked as new).
- `AC-1..N` are specific enough to pass/fail objectively in a code review.
- Every phase has a concrete verification step matching the repo's actual scripts.
- No implementation code was edited (unless the user explicitly asked to start implementing after planning).
