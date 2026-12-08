# Kampánykörút

<p align="center">
  <img src="apps/kampanykorut/public/kampanykorut-demo.gif" width="900" alt="Gameplay preview">
</p>

An interactive election simulation game built with React and TypeScript. Players make strategic policy decisions that dynamically affect election results, candidate demographics, and party support across Hungarian electoral districts.

## 🗳️ Overview

**Kampánykörút** is a domain-driven, fully-typed election simulation game where:

- 🎯 Players make decisions during campaign turns
- ⚡ Each decision applies effects to electoral data (vote shares, candidate lists, demographics)
- 📊 Results are calculated in real-time using deterministic mandate algorithms

## 🛠️ Tech Stack

- ⚛️ **Frontend**: React 19.2 + TypeScript 5
- ⚡ **Build Tool**: Vite 7
- 🎨 **Styling**: Tailwind CSS 4
- 💾 **Client Persistence**: Dexie (IndexedDB) + `localStorage`
- 🖥️ **Backend (`campaign-api`)**: Node.js 24, Fastify 5, TypeBox, Zod, Mongoose (MongoDB)
- 🧪 **Testing**: Vitest + @testing-library/react, Playwright (e2e & component tests)
- 📖 **Component Explorer**: Ladle
- 🧩 **State Management**: tsyringe (dependency injection)
- ✅ **Code Quality**: ESLint, Prettier, Husky

## 🔒 Core Invariants

The domain enforces strict constraints:

1. **Vote Preservation**: Vote shares must sum to 1.0
2. **Mass Conservation**: Effects must preserve total electoral mass
3. **Delta Equilibrium**: Vote redistribution must balance (DeltaSum ≈ 0)
4. **Domain Purity**: No React imports or side effects in `/domain`

## 🚀 Getting Started

### Prerequisites

- 🟢 Node.js 22+ (Node.js 24 recommended for `apps/campaign-api`)
- 📦 Yarn Classic (`corepack enable` — pinned via `packageManager` in the root `package.json`)

## Apps

Yarn (Classic v1) workspaces monorepo.

- [`apps/kampanykorut`](apps/kampanykorut) — the Kampánykörút election simulation game (see its README for details).
- [`apps/campaign-api`](apps/campaign-api) — Fastify backend service (news sync from GitHub Discussions, bug reports, play-time tracking).
- [`apps/campaign-maker`](apps/campaign-maker) — campaign authoring tool (early scaffold).
- [`apps/campaign-mcp`](apps/campaign-mcp) — local read-only MCP server for inspecting, validating, and simulating shipped campaigns.
- `shared/` — framework-agnostic domain engine, types, campaign validators, logger, storage, and shared UI primitives.

### Development

```bash
corepack enable        # ensures Yarn Classic 1.22.x is used (see root package.json "packageManager")
yarn install            # installs all workspaces from the repo root

yarn kampanykorut      # Game dev server: http://localhost:3000
yarn cmaker            # Campaign Maker dev server: http://localhost:3001
yarn api               # Campaign API dev server: http://localhost:4000
yarn campaign-mcp      # Local campaign MCP server (stdio)
```

Starts the Vite dev server with HMR (or `tsup --watch` for `campaign-api`).

### Build

```bash
yarn build:kampanykorut # Build Kampánykörút (tsc + Vite + prerender)
yarn build:cmaker       # Build Campaign Maker
yarn build:api          # Build Campaign API
```

Compiles TypeScript and optimizes with Vite (or bundles the API with `tsup`).

### Testing

```bash
yarn test               # Run game/domain unit tests (Vitest, watch mode)
yarn test:api           # Run Campaign API unit & integration tests
yarn validate:campaigns # Validate all shipped campaign JSON data
yarn playwright         # Playwright e2e tests (headless CLI)
yarn playwright:headed  # Playwright e2e tests (UI mode + headed)
yarn test-ct            # Playwright component tests (headless CLI)
yarn playwright:ct      # Playwright component tests (UI mode)
```

### Performance testing

Run `yarn perf:http` and `yarn perf:browser` with Grafana k6. See the [performance testing guide](performance/README.md) for setup, target selection and thresholds.

### Code Quality

```bash
yarn lint          # Check for linting issues
yarn lint:fix      # Auto-fix linting issues
yarn format        # Format code with Prettier
yarn format:check  # Check formatting without changes
```

### Component Explorer (Ladle)

```bash
yarn ladle  # Start Ladle dev server at http://localhost:6006
```

## 📄 License

All rights reserved — see [LICENSE](./LICENSE).

### Third-party data

The Budapest district boundaries in `apps/kampanykorut/public/assets/jsons/shared/budapest_districts.json` are derived from [OpenStreetMap](https://www.openstreetmap.org/copyright) data, © OpenStreetMap contributors, available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). The game shows this attribution on every map drawn from that file.
