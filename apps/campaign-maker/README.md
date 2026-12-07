# Campaign Maker

Community campaign authoring tool for **Kampánykörút**. Currently an early scaffold implementing the main menu and the first wizard steps (`basics` and `parties`) with local draft persistence.

## Tech Stack

- React 19 + TypeScript + Vite 7
- Tailwind CSS 4 + shared primitives from `@shared/ui`
- `react-router` + `tsyringe` DI + `i18next` (`hu` / `en`)
- Shared domain types and `StorageEngine` from `shared/`

## Commands

Run from the **repository root**:

```bash
yarn cmaker              # Dev server at http://localhost:3001
yarn build:cmaker        # Type-check (tsc -b) and build with Vite
yarn workspace campaign-maker lint     # Run Oxlint
yarn workspace campaign-maker preview  # Preview production build
```

## Structure

```text
src/
├── components/
│   ├── RootLayout.tsx
│   └── ui/
│       ├── config/      # Campaign wizard shell and steps (BasicsStep, PartiesStep, PlaceholderStep)
│       ├── form/        # Form controls
│       └── menu/        # MainMenu
├── di/                  # tsyringe container setup
├── logic/
│   ├── application/     # IdGenerator, SessionKey
│   ├── i18n/            # i18next setup
│   └── langs/           # hu_lang.json, en_lang.json
├── router.tsx           # Route definitions (/ and /new-campaign/:draftId/:step)
└── types/               # App-local TypeScript augmentations
```
