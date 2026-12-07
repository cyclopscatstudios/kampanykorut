# Kampánykörút Code Review Rules & Checklists

Used by the `kk-code-review` skill. Paste only the sections matching the diff into the Standards sub-agent prompt.

---

## CI Skip List (always skip — already enforced by tooling)

Do **not** report findings that CI (`github-ci.yml`, `campaign-api.yml`) or ESLint (`eslint.config.js`) already catches:

- Prettier formatting (`yarn format:check`)
- Import sorting and duplicate imports (`simple-import-sort`, `import/no-duplicates`, `import/first`)
- Explicit `any` (`@typescript-eslint/no-explicit-any`)
- `shared/{domain,logic,types,ui}` importing from `apps/` (`import/no-restricted-paths`)
- Basic TypeScript type errors (`tsc -b`, `typecheck`)
- Standard campaign JSON schema checks caught by `yarn validate:campaigns`

---

## General Rules (always include)

- **Comments:** Keep comments rare. Only explain non-obvious _why_. Flag comments that restate what code does or narrate the current task/fix.
- **Import aliases (`Should fix`):** In `apps/kampanykorut` use `@shared/*` and `@logic/*` aliases; relative imports only within the same folder or its subfolders (no `../` climbing across modules).
- **Error handling:** Validate at system boundaries (user input, network, storage, external APIs); avoid defensive guards for impossible internal states.
- **No dead code or shims:** Delete unused code rather than commenting it out or prefixing with `_`. Do not add feature flags or backwards-compatibility shims when direct changes suffice (unless migrating persisted player data).
- **Non-partisanship (`PRODUCT.md`):** Code, UI, copy, and balancing must treat all playable sides even-handedly.

---

## Domain & Invariants (`shared/domain/**`, `shared/types/**`)

- **Strict purity (`Blocker`):** Zero React imports, zero DOM/storage access, zero I/O, and zero non-determinism (`Date.now()`, `Math.random()`, locale-dependent sorting) inside `shared/domain/`.
- **Electoral invariants (`Blocker`):**
  - Vote shares sum to `1.0` (vote preservation).
  - Effects preserve total electoral mass (mass conservation).
  - Vote redistributions balance: `ΣDelta ≈ 0` (delta equilibrium).
- **Import discipline (`Should fix`):** External callers import via `@shared/domain`. Inside `shared/domain/`, keep relative imports within the same folder and use `@shared/domain/<folder>/<Module>` across folders.
- **Domain test coverage (`Should fix`):** New or changed transformers/modifiers must have pure unit tests (no mocks) covering happy path, zero-delta, and edge redistribution cases.

---

## UI, Mobile Layout & i18n (`apps/kampanykorut/src/components/**`, `shared/ui/**`)

- **No calculation logic in components (`Should fix`):** Electoral math belongs in `shared/domain/`; derived presentation state belongs in `apps/kampanykorut/src/logic/view/`.
- **Mobile layout traps (`Should fix`):**
  - Any bare fixed pixel width (e.g. `w-[650px]`) without a responsive guard (`w-full md:w-[650px]` or `hidden md:flex`) risks horizontal overflow (`scrollWidth > innerWidth`) on mobile viewports.
  - `h-full` chains across plain intermediate `<div>`s break on mobile; prefer `flex flex-col` ancestors with `flex-1 min-h-0` and inner `overflow-y-auto` (resetting with `md:flex-none` when desktop uses fixed height).
- **React performance (`Should fix`):** Wrap heavy components in `React.memo`; avoid allocating new objects/arrays/callbacks inline during render when passed to memoized children; use stable list keys (not array index for dynamic lists).
- **Buttons (`Should fix`):** Build every button with `@shared/ui/Button` and one of its existing variants; do not hand-roll button styles or add new variants without need.
- **i18n (`Should fix`):** No hardcoded user-facing Hungarian or English strings in components; add matching keys for both `hu` and `en` under `apps/kampanykorut/src/logic/langs/`.
- **Design consistency (`Nit` or `Should fix`):** Use tokens and patterns from `apps/kampanykorut/DESIGN.md` rather than ad-hoc hex colors or typography styles; preserve OpenStreetMap ODbL attribution on map surfaces.

---

## State, Persistence, DI & Tests (`apps/kampanykorut/src/logic/**`, `di/**`, `**/*.test.ts*`)

- **IndexedDB / StateEngine safety (`Blocker`):**
  - Read paths (`getCampaignState`, `getHistory`, `StateHandler`) must stay synchronous from memory — never reintroduce per-render `localStorage` `JSON.parse`.
  - Any full page reload or session switch that follows a state write must `await` pending IDB writes (`flush()`) first.
  - Route loaders reading session state must be wrapped in `afterHydration()` (`router.tsx`, awaits `SessionStore.ready()`).
  - Migrations from legacy `localStorage` data must never delete old keys before IDB writes succeed, and corrupted legacy entries must not block database open/hydration.
- **DI singletons (`Should fix`):** Register new services in `apps/kampanykorut/src/di/container.ts`; do not break `reflect-metadata` load order (`main.tsx`, `testing/setup.ts`).
- **Test hygiene (`Should fix`):**
  - Prefer `.test.ts` for pure domain/application logic; `.test.tsx` is only for tests that render React JSX (`vite.config.ts` supports both).
  - Do not import `reflect-metadata` manually in Vitest tests (`testing/setup.ts` already imports `fake-indexeddb/auto`, `reflect-metadata`, container, and i18n).
  - Do not import Vitest globals (`describe`, `it`, `expect`, `beforeEach`, `afterEach`); do explicitly `import { vi } from "vitest"`.
  - Clean up singleton state, spies, and storage in `afterEach`/`afterAll`: `vi.restoreAllMocks()`, `localStorage.clear()`, Dexie/IndexedDB reset (`await db.delete(); await db.open()`) when touching `SessionStore`/`StateEngine`, and `configEngine.configure(null, undefined, true)` when seeding `ConfigEngine`.
  - Do not assert TypeScript-only structure or private implementation details.

---

## Campaign Data & Balance (`apps/kampanykorut/public/campaigns/**`, `shared/validation/**`)

- **Branch parity (`Blocker`):** Every conditional branch (`requires`, `blocks`, `visibleIf`) must yield the exact same number of player decisions; non-static branches need a playthrough test.
- **ID vs. route (`Should fix`):** Do not confuse campaign `listing.id` (from `manifest.json` / `campaigns.json`) with folder `route` name.
- **Schema changes (`Should fix`):** Any new/changed campaign JSON field must update `shared/types/`, `shared/validation/campaignValidator.ts`, `apps/kampanykorut/CAMPAIGN.md`, and `apps/kampanykorut/schema-changelog.md`.
- **Answer labels (`Should fix`):** An answer label describes the action the candidate takes, not its effect or a value judgement (e.g. "Bejárja a falvakat", not "Népszerűbb lesz vidéken").
- **Balance & neutrality (`Should fix`):** Balance claims should be backed by reproducible simulation (`campaign-mcp` / `window.kampanykorut.simulateCampaign`), not intuition. Content must stay non-partisan and distinguish historical fact from alternate history.

---

## Campaign API (`apps/campaign-api/**`)

- **Input & config validation (`Blocker`):** Every route must define TypeBox request/response schemas; environment variables must go through Zod config validation. Never bake secrets into Dockerfiles or images.
- **Security & abuse protection (`Blocker`):** Public endpoints need `@fastify/rate-limit`; untrusted Markdown/HTML (e.g. GitHub Discussions) must pass through `sanitize-html`; verify webhook signatures (`GITHUB_WEBHOOK_SECRET`).
- **Error contract (`Should fix`):** Errors must conform to RFC 9457 `application/problem+json` with JSON pointers in `errors[].path`.
- **DI build note (`Should fix`):** `src/server.ts` must keep `reflect-metadata` as the first import when touching `shared/domain` decorators.
- **Tests (`Should fix`):** API route/integration changes should have Vitest coverage using `fastify.inject` (and `mongodb-memory-server` when touching persistence).

---

## Privacy & Analytics (`**/posthog/**`, `**/sentry*`, `**/legal/**`)

- **Zero PII / political leakage (`Blocker`):** Never send answer text, political preference tied to a user, bug-report email beyond the explicit opt-in endpoint, or `localStorage` contents to PostHog or Sentry.
- **Typed events & disclosure (`Should fix`):** All PostHog events must be typed in `apps/kampanykorut/src/logic/infra/posthog/events.ts`, respect Settings opt-out, remain cookieless, and update `apps/kampanykorut/legal/privacy_hu.md` + `privacy_en.md` if data collection changes.

---

## Fowler Code Smell Baseline (always judgement calls — repo standards override)

Each smell is a heuristic (`Nit / Smell`), never a hard violation. Suppress any smell endorsed by repo conventions.

- **Mysterious Name:** Name does not reveal what a function, variable, or type does/holds. -> Rename; if no honest name fits, revisit the design.
- **Duplicated Code:** Same logic shape repeats across hunks or files in the diff. -> Extract shared helper/module.
- **Feature Envy:** Function reaches into another object's data more than its own. -> Move logic closer to the data.
- **Data Clumps:** Same group of parameters/fields travels together repeatedly. -> Bundle into a single domain type.
- **Primitive Obsession:** Bare string/number standing in for a distinct domain concept. -> Introduce a small branded/union type.
- **Repeated Switches:** Same `switch`/`if`-cascade on the same discriminant recurs. -> Replace with a map or polymorphism.
- **Shotgun Surgery:** One logical change forces scattered edits across many files. -> Co-locate what changes together.
- **Divergent Change:** One module is edited for several unrelated reasons. -> Split by single responsibility.
- **Speculative Generality:** Abstractions, params, or hooks added without a current caller/spec need. -> Delete and inline until needed.
- **Message Chains:** Deep `a.b().c().d()` walks coupling callers to structure. -> Hide behind one method on the owning object.
- **Middle Man:** Wrapper that mostly delegates unchanged. -> Call the target directly.
- **Refused Bequest:** Subclass/implementer ignores most inherited behavior. -> Prefer composition over inheritance.
