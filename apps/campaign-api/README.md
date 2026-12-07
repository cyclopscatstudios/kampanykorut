# campaign-api

Backend service for Kampánykörút (`apps/kampanykorut`): syncs and serves
news from GitHub Discussions, handles in-game bug reports and notification
emails, and tracks anonymous play time (with campaign bundle support planned
for `apps/campaign-maker`).

Stack: Node.js 24, TypeScript, Fastify 5, TypeBox route schemas, Zod-validated
configuration, OpenAPI via `@fastify/swagger`.

## Development

```sh
cp apps/campaign-api/.env.example apps/campaign-api/.env
yarn api          # build in watch mode and restart on change
yarn test:api     # unit + integration tests (Vitest, fastify.inject)
yarn build:api    # bundle to apps/campaign-api/dist
```

The server listens on `http://localhost:4000` by default.

| Path                | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `/health`           | Liveness probe                                 |
| `/ready`            | Readiness probe (database, storage once added) |
| `/api/v1/docs`      | Swagger UI (when `API_DOCS_ENABLED=true`)      |
| `/api/v1/docs/json` | OpenAPI spec                                   |
| `/api/v1/*`         | Feature endpoints                              |

Errors are returned as RFC 9457 `application/problem+json`; validation errors
include the JSON pointer of each invalid field in `errors[].path`.

## Build notes

`shared/domain` uses tsyringe decorators with emitted metadata, which esbuild
cannot produce. `tsup` therefore transpiles through `@swc/core` (enabled by
`emitDecoratorMetadata` in `tsconfig.json`), and `src/server.ts` imports
`reflect-metadata` first. Imported `shared/` code is bundled into `dist/`.

## Docker

Deployment with the game, MongoDB and the GitHub Apps (in Hungarian): [docs/telepites.md](../../docs/telepites.md).

Build from the repository root so `shared/` is in the context:

```sh
docker build -f apps/campaign-api/Dockerfile -t kampanykorut-api .
docker run --rm -p 4000:4000 kampanykorut-api
```

The runtime image contains only the API's production dependencies.
Secrets are never baked into the image; pass them as environment variables.

## GitHub integration

The news box is fed from GitHub Discussions, read through a GitHub App
installation (`src/integrations/github`). One-time setup, no code involved:

1. **Repository → Settings → Features:** enable Discussions.
2. **Discussions → Categories → New category:** name `Hírek`, format
   **Announcement** (only maintainers can open topics, players can comment).
3. **GitHub App** (the same app the bug reports use; create it under the
   organization if it does not exist yet):
   - Repository permissions: `Discussions: Read-only` and
     `Issues: Read and write` (plus `Metadata: Read-only`, which GitHub adds
     automatically).
   - Webhook URL: `https://<api-host>/webhooks/github`, content type
     `application/json`, with a random secret (`openssl rand -hex 32`).
   - Subscribe to events: `Discussion` and `Issues`.
   - Install it on the `kampanykorut` repository only.
4. Put the credentials into `.env`:
   - `GITHUB_APP_ID`: App settings → _App ID_.
   - `GITHUB_APP_PRIVATE_KEY`: App settings → _Generate a private key_.
   - `GITHUB_APP_INSTALLATION_ID`: the number at the end of the installation
     URL (`/settings/installations/<id>`).
   - `GITHUB_WEBHOOK_SECRET`: the webhook secret from step 3.

The news category is looked up by `GITHUB_NEWS_CATEGORY` (name or slug), so its
node ID never has to be copied by hand.

### News sync

News discussions follow the parsing rules below (authoring notes live in the
local gitignored `docs/` folder when present).

- `POST /webhooks/github` verifies `X-Hub-Signature-256` and dispatches events
  to the registered handlers. For `discussion` events in the news category (or
  for news that already exist), the discussion is re-fetched over GraphQL and
  stored or hidden.
- On startup a full sync pages through the whole category and hides stored
  news that no longer exist there. Every `NEWS_SYNC_INTERVAL_MINUTES` the
  latest 20 discussions are re-synced to recover missed webhooks.
- Parsing rules: type from the `uj-funkcio` / `frissites` / `kampany` /
  `javitas` label, `lang:en` label for English, first image is the cover,
  first paragraph is the lead, a last paragraph that is a single link is the
  CTA, and a trailing `lejár: YYYY-MM-DD` line sets the expiry (end of that day,
  Budapest time). Closed discussions are hidden.

### News storage, images and API

- With `MONGODB_URI` set, news live in the `news` collection (unique
  `githubId` and `number`); without it they are kept in memory and refilled by
  the startup sync. `/ready` then also checks MongoDB.
- With the `S3_*` variables set, the first image becomes a 1200×675 WebP cover
  and a 320×320 thumbnail, other images a WebP of at most 1200 px width, under
  `news/<hash of source URL>/`. Images that fail to copy are left out and
  retried on the next sync; GitHub attachment URLs are never served.
- Without `S3_*` in development, images are written to `.data/assets` and
  served by the API under `/api/v1/assets/`. `ASSETS_DIR` does the same in any
  environment (the image prepares a writable `/app/data/assets` for a volume);
  otherwise news are shown without images.
- The markdown is rendered with `markdown-it` and cleaned with `sanitize-html`
  (paragraphs, emphasis, lists, links, images, h2/h3, blockquote). External
  links get `target="_blank" rel="noopener noreferrer"`.

| Path                       | Purpose                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `GET /api/v1/news`         | Visible, not expired news, pinned first; `?limit=` (≤ 20), `?lang=` |
| `GET /api/v1/news/archive` | All published news incl. expired; `?limit=`, `?type=`, `?cursor=`   |
| `GET /api/v1/news/:number` | One news item with its sanitized `html`                             |

The read endpoints send `Cache-Control: public, max-age=300` and an `ETag`.
`?lang=en` falls back to Hungarian while there are no visible English news.

### Server-rendered news pages

Search engines and link previews (Facebook, Messenger) do not run the SPA, so
the API also renders plain HTML pages with Open Graph tags and `NewsArticle`
structured data. Links point to `SITE_URL`.

| Path                    | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `GET /news`             | News list; `?type=feature\|update\|campaign\|fix`, `?cursor=` |
| `GET /news/:number`     | One news item; hidden or missing news answer a `noindex` 404  |
| `GET /news/sitemap.xml` | Sitemap of all published news (listed in `robots.txt`)        |

The game's nginx (`apps/kampanykorut/nginx.conf`) forwards `/news`, `/api/`
and `/webhooks/` to `API_UPSTREAM` (default `http://campaign-api:4000`,
resolved through `NGINX_RESOLVER`, default Docker DNS `127.0.0.11`). When the
API is unreachable, `/news` falls back to the SPA's own news pages.

### Bug reports

The in-game bug reporter posts to `POST /api/v1/bug-reports`
(`src/modules/bug-reports`). The backend opens the GitHub issue as the GitHub
App and, if the player left an email address, mails them when the issue is
closed as completed. The address is stored only in MongoDB, never in the
public issue.

- **Submit:** validation, honeypot (`website`), Cloudflare Turnstile
  (`TURNSTILE_SECRET_KEY`), 5 requests / hour / IP, duplicate texts within a
  day return the existing report, and emails / phone numbers are redacted from
  the text. The record is saved as `githubStatus: pending` first; if GitHub
  fails the answer is still `202` with `issueNumber: null`, and a job retries.
  Without the GitHub App the endpoint answers `503`.
- **Emails** go through an outbox in the record's `notifications` array, sent
  by a job every minute over SMTP (`SMTP_*`), with up to 5 attempts. The
  confirmation mail links to `GET /api/v1/bug-reports/confirm/:token`, which
  only shows a button; the button `POST`s, so link scanners cannot confirm.
  Tokens are random and only their SHA-256 hash is stored.
- **Closing:** the `issues` webhook (`closed` / `reopened`) updates the status;
  `completed` queues one "fixed" mail for a confirmed address, atomically, so
  redeliveries and repeated closes send one mail. `not_planned` and
  `duplicate` send nothing. A daily job re-reads recently closed `has-contact`
  issues to catch missed webhooks.
- **Retention:** unconfirmed addresses are deleted after 7 days, confirmed ones
  after the "fixed" mail or after 12 months. The "fixed" mail carries
  `List-Unsubscribe` / one-click headers pointing to
  `POST /api/v1/bug-reports/unsubscribe/:token`.

### Play time

The game posts to `POST /api/v1/play-time/:sessionId/events`
(`src/modules/play-time`) with `{ type, campaignId }`, where `type` is `start`,
`heartbeat`, `pause` or `finish`. The client never sends durations; the API
measures the time between events with its own clock and stores one record per
game session in the `playTimes` collection (`activeMs`, `segments`, `status`,
`startedAt`, `finishedAt`).

- The game sends `start` when a game route (`/game/:id`, dashboard, coalition)
  is visible, a `heartbeat` every 30 s, `pause` when the tab is hidden, the
  page is closed or the player leaves the game, and `finish` when the final
  result screen loads. Players who turned off the usage statistics send
  nothing.
- Time between two events counts only while the session is active and the gap
  is at most 90 s, so a lost `pause` (crash, killed tab) adds no time away.
  Several tabs of one session are counted once.
- Events after `finish`, and `pause` / `finish` for unknown sessions, are
  ignored. Concurrent updates are resolved with a `revision` field. The
  endpoint allows 60 requests / minute / IP and answers `204`.
