# streamy-frontend

The web client for [streamy-backend](https://forgejo.apps.lab.bamboo.grobler.fyi/franco-grobler/streamy-backend): Vue 3,
Vite and strict TypeScript, styled with vanilla CSS.

## Getting started

Every tool comes from [devbox](https://www.jetify.com/devbox), pinned in `devbox.json`; pnpm comes through corepack at
the version in `package.json`.

```sh
devbox run setup        # install dependencies and the git hooks
devbox run -- pnpm dev  # start the dev server
```

## Scripts

  | Script           | Does                                                      |
  | ---------------- | --------------------------------------------------------- |
  | `dev`            | Vite dev server                                           |
  | `build`          | production build into `dist/`                             |
  | `preview`        | serve the production build                                |
  | `typecheck`      | `vue-tsc --build` over app, tests and config              |
  | `test`           | unit tests (Vitest, happy-dom)                            |
  | `test:coverage`  | unit tests, failing below 100% coverage                   |
  | `lint`           | oxlint, type-aware, every rule category                   |
  | `lint:fix`       | oxlint's safe fixes                                       |
  | `format`         | oxfmt for code, panache for Markdown, writing             |
  | `format:check`   | both, failing on any unformatted file                     |
  | `lint:css`       | stylelint over `.css` and `<style>` blocks                |
  | `lint:md`        | panache: broken references, heading hierarchy             |
  | `duplication`    | jscpd: any clone of 30+ tokens fails                      |
  | `knip`           | unused files, exports and dependencies                    |
  | `spellcheck`     | typos (the binary comes from devbox)                      |
  | `dashes`         | fails on an em or en dash in any file, generated included |
  | `secrets`        | gitleaks over the full git history                        |
  | `sast`           | semgrep with the `p/default` rules and the repo's own     |
  | `generate:api`   | the API SDK, from `openapi/streamy.yaml`                  |
  | `api:check`      | fails if the committed SDK is not what the spec generates |
  | `verify`         | every gate above, in the order CI reports                 |
  | `changelog`      | `CHANGELOG.md` as release `<tag>` would write it          |
  | `release:assets` | a tag's release notes and files, into `release/`          |

## Layout

```text
src/
  main.ts        entry: mounts the app with the router and the API
  App.vue        the shell every page renders inside
  api/           the Streamy API: client, BaseApi, and one class per domain
  components/    pieces views share: a video card, a channel byline, the player
  composables/   reactive helpers, such as useAsync for a load's state
  lib/           plain functions: formatting durations, counts and ages; attaching a stream
  router/        route table and router factory
  views/         one component per route, loaded lazily
  styles/        global stylesheets
```

Tests sit next to the code they cover as `*.test.ts`. A component that loads data is mounted with
`mountWithApi(routes, mounting)`, where `routes` gives the answers for each path (`{ path: answers }`): requests are
answered by path, so a component's parallel requests can arrive in any order, and `sent()` lists what was asked for, as
`METHOD /path`. `memoryRouter()` provides the router. Fixtures for feed items, videos, stats, channels, playback,
comments and playlists are in `src/api/testing/fixtures.ts`, and the HTTP statuses tests answer with in
`src/api/testing/http.ts`.

## Playback

Videos stream as HLS. `VideoPlayer` asks the playback API for the stream's signed URLs and its caption tracks, and
`attachStream` plays it: browsers that play HLS themselves (Safari, iOS, recent Chrome) are given the URL, and the rest
get [hls.js](https://github.com/video-dev/hls.js), downloaded only then, as its own chunk. Captions are WebVTT
`<track>`s, named by their language. A viewer starts where they left off, unless they stopped in the last 30 seconds.
Each failure says what happened: no access, still processing, a browser that cannot play HLS, or a stream that stopped
(with "Try again", which asks for fresh signed URLs).

`PlaybackReport` tells the playback API about each viewing. A session opens when the video first plays, heartbeats carry
the position, speed and buffering at the interval the session asks for, a pause reports at once, and the session ends
when the player goes. A tab that closes without ending it leaves it to the server's sweep. Reporting is best effort: a
failed call never reaches the player. A viewer who is not signed in is keyed on a random `clientId`, kept in local
storage until the site's data is cleared.

## Sessions

`Session` (`src/session/session.ts`) holds who is signed in.

- **Tokens.** The access token (five minutes) lives in memory only. The refresh token (two hours) is kept in session
  storage for the tab, or in local storage when the viewer asks to stay signed in on the device, so a reload signs them
  back in. The API sends both tokens in a JSON body and has no cookie mode, so some script-readable store is
  unavoidable; the tab is the narrower default.
- **Requests.** Every API request carries the access token (`session.accessToken`). `session.fetch`, the API client's
  fetch, answers a 401 to a request that carried a token by exchanging the refresh token once, however many requests
  were refused together, and sending each again with the new token. A refresh token the API refuses ends the session.
- **Signing out.** The API has no revocation: signing out forgets both tokens here, and they expire on their own.
- **In components.** `useSession()` gives the session: `session.signedIn.value` says whether someone is signed in. The
  header offers "Sign in" (coming back to the page after) or the account menu with "Sign out".
- **Pages that need an account.** A route with `meta: { requiresSignIn: true }` sends anyone signed out to sign in, with
  `next` set to come back after. `next` is followed only when it is a path within the app.
- **Creating an account.** `/create-account` registers, signs in to the new account and carries on to `next`. Fields use
  `TextField` with the API's limits from `ACCOUNT_FIELDS` (`src/lib/fields.ts`); `fieldErrors(error)` reads what an API
  error says against each field.
- **The viewer's channel.** `GET /users/me/channel` says which channel is theirs, or (a 404 problem document) that they
  have none. The app asks once a visit and shares the answer (`provideOwnChannel`, `useOwnChannel`): the account menu
  links to their channel, the studio pages work on it, and the comments it wrote are theirs to edit or delete. A
  plain-text 404, from something in front of the API, is a failure, not "no channel" (`isNotFoundProblem`).
- **Creating a channel.** `/channel/new` (signed in only) claims a handle and names the channel, then asks for the
  viewer's channel again. The account menu and the studio offer it to someone with none, and the page says so when the
  API refuses a second.
- **Tests.** `testSession(signedIn?)` (`src/session/testing.ts`) gives a session over fake token calls, and
  `signedOutPlugin()` one to install where the header is mounted; `routerAt(path, session)` signs the router in too.

## Design tokens

`src/styles/tokens.css` is the only place a raw colour, size, font, radius, shadow, duration or z-index may appear.

- **Primitives** (`--primitive-*`) are the palette. Only `tokens.css` reads them.
- **Semantic tokens** name a role: `--color-text`, `--color-accent`, `--space-4`, `--text-xl`, `--radius-media`,
  `--duration-quick`. Components use these and nothing else.
- **Themes.** Every colour role is one `light-dark()` pair, so light and dark follow the system preference;
  `<html data-theme="light|dark">` pins one. Lightning CSS lowers `light-dark()` for browsers without it.

stylelint enforces both rules: a literal value where a token belongs, or a `var(--primitive-…)` outside `tokens.css`,
fails `lint:css`. `src/styles/base.css` styles bare elements from the semantic tokens; the reset is exempt, as it only
normalises browsers. `base.css` also holds the patterns more than one component uses, so jscpd never finds them twice:
`.display` and `.control`, `.linked-card` with its `.card-link`, `.cluster` (a row that wraps), `.facts`, `.secondary`,
`.notice`, `.well`, `.scrim`, `.avatar`, `.quiet` (a button that reads as a link), `.pill` (a toggle that stays down
while on) with its slimmer `.small-pill`, `.video-grid`, `.field` (a text field), `.check` (a checkbox or radio button
with its words), `.choices` with its `.choice` (links to views of one thing, as pills), `.as-typed` (text with its
author's line breaks), `.accent-fill` (the accent filled in, as on a button), `.media-row` (a thumbnail beside lines
about it), `.tag` (a small label over something else), and the two title styles: `.card-title` for a title on a card or
a list row (body type, two lines at most) and `.long-title` for a page heading that holds someone's title, such as a
video's or a playlist's (one step below the page heading size, never cut short).

Type is Bricolage Grotesque for display and Instrument Sans for text, self-hosted from Fontsource.

## Linting

`.oxlintrc.json` turns on every oxlint category, nursery included, as errors, with type-aware rules from
oxlint-tsgolint. A rule is only switched off where it contradicts another rule, the formatter, TypeScript or a Vue
convention, and the config says why beside it. Inline `oxlint-disable` comments that suppress nothing fail the run. Code
in `src` imports through the `@/` alias only; a relative import (`./`, `../`) fails lint.

Beyond the linter:

- **Duplication.** jscpd fails on any clone of 30 tokens and 3 lines or more, in two runs. The first finds exact copies
  in everything: TypeScript, tests, Vue, CSS and HTML. The second finds copies with renamed identifiers in TypeScript,
  tests included. CSS and Vue stay out of the second run: a token-built stylesheet is nothing but property and token
  names, so once names are ignored, any few declarations match any others. Both runs skip `import` statements: two files
  importing the same modules share no logic, and there is nothing to extract. Extract the shared code; never raise the
  threshold.
- **Repo rules.** `.semgrep/` holds rules for what the general linters can't see: `pnpm sast` (`scripts/sast.sh`, which
  CI runs too) tests each against its fixture, then runs them over `src/`, with `.semgrepignore` keeping the fixtures
  out. `http-status`: an HTTP status is named once, in `src/api/http-status.ts`. A status constant is a handful of
  tokens, far below what jscpd compares, so a copy in each component would otherwise pass.
- **Dead code.** knip fails on unused files, exports, types and dependencies.
- **CSS.** stylelint's standard config, plus no IDs, no `!important`, no named colours and a specificity cap. A
  `stylelint-disable` must say why (`-- reason`), and one that disables nothing fails.

## Dependency policy

Versions in `package.json` are exact. pnpm will not resolve a release younger than a week (`minimumReleaseAge` in
`pnpm-workspace.yaml`): a compromised release is usually caught within days.

## CI

`.forgejo/workflows/ci.yml` runs on every pull request (including a retitle) and on `main`: every gate script, plus
typos, the dash check, gitleaks and semgrep. The gates share three jobs (`quick`, `full` and `sast`), one step per gate,
so a run does not tie up the instance's few runner slots with a container per gate. A failed gate does not stop the
others. A pull request gets one comment with the result, passed or failed (each failed gate with the end of its output),
which every later run posts afresh, next to its commit, and deletes the one before. Every tool comes from devbox,
through the runner host's Nix store, so `devbox.lock` is the only place a version is set and `devbox run -- pnpm verify`
runs the same gates locally.

A stacked pull request (one whose base is another pull request's branch) gets the `quick` job only: the commit
convention, `format:check`, `lint`, `typecheck`, `test:coverage`, typos and the dash check. Everything runs for a pull
request into `main`, and a stacked one is retargeted to `main` before it can land, so nothing lands unchecked. Editing a
pull request's description runs nothing; a new title runs the commit convention, and a new base runs everything.

Two more jobs build and publish the image. `image` builds the `Containerfile` through buildkitd on the lab's builder,
for a pull request into `main` and on `main`; a pull request from a fork gets no secrets and skips it. `publish`, on
`main` once every gate and `image` have passed, pushes it to the lab registry as
`forgejo.apps.lab.bamboo.grobler.fyi/streamy/streamy-frontend`, tagged with the commit's first 12 characters, and as
`main` while that commit is still `main`'s head. A run on `main` is never cancelled by the next merge, so every merge
publishes.

## Image

The `Containerfile` builds the app with `pnpm build` against `VITE_API_BASE_URL=/api`, then serves `dist/` with Angie on
Debian (`deploy/angie.conf`): as user 101, on port 8080, writing nowhere but `/tmp`, so it runs with a read-only root
filesystem. Paths that are not files get `index.html` for the router; `assets/`, named by content hash, are cached for
good, and nothing else is. `/healthz` answers 204. It serves files only: where it is deployed, the Gateway sends `/api`
to the backend and the storage buckets' paths to Garage on the same host, so the page makes no cross-origin request.

## Releases

The Release workflow (`.forgejo/workflows/release.yml`, `scripts/release.sh`) makes the same release on Forgejo and on
the GitHub mirror: notes from the tag's commits, the tagged tree as a tarball and a zip, and `SHA256SUMS`. The changelog
comes from the conventional commits, grouped by `cliff.toml`.

To release, run Prepare release (`.forgejo/workflows/prepare-release.yml`) on `main` (Actions, Prepare release, Run
workflow), with a version such as `v1.2.3` or without one, for the next from the commits since the last tag. It writes
`CHANGELOG.md`, commits it to `main` as `chore: release <tag>`, tags that commit and pushes both, and the tag's push
starts the Release workflow, which publishes.

`pnpm changelog v1.2.3` shows what CI would write, and `pnpm release:assets <tag>` builds a tag's files into `release/`.
Prepare release pushes as `streamy-frontend-release`, with the `RELEASE_TOKEN` secret: in homelab-infra that user is the
only one `main` lets push and the only one who may push a `v*` tag. GitHub's release is made as the publisher GitHub
App, with a token minted each run: it needs the `GH_APP_ID` and `GH_REPOSITORY` variables and the `GH_APP_PRIVATE_KEY`
secret. homelab-infra sets all of these.

## Commits

Conventional Commits, enforced by [committed](https://github.com/crate-ci/committed) with the rules in `committed.toml`:
from the commit-msg hook, against the pull request title (the subject a squash merge lands), and against the commit that
lands on `main`. Scopes are listed in `committed.toml`; add one in the change that creates the area it names.

The pre-push hook runs `pnpm verify`. Hooks are a convenience: CI is the gate.

## API

The SDK is generated by [Hey API](https://heyapi.dev) from `openapi/streamy.yaml`, the backend's bundled OpenAPI
document, into `src/api/generated/`, and committed: what runs in production is what is in the repository.

- **Vendored spec.** `openapi/SOURCE` records the backend commit it came from, and the copy is formatted by oxfmt.
  `scripts/sync-openapi.sh <ref>` refreshes it; then `pnpm generate:api`, and commit both. `api:check` (in `verify` and CI)
  regenerates and fails on any difference, so the SDK cannot drift from the spec or be edited by hand.
- **Validated.** Hey API also generates Zod schemas, and every operation validates its request before sending it and its
  response before returning it.
- **Formatted** by oxfmt like the rest of the code. It is not linted, spellchecked or scanned for duplication: those
  findings would be Hey API's or the backend's to fix.
- **Typed separately.** The generated code is its own TypeScript project (`tsconfig.sdk.json`) under plain `strict`,
  because Hey API's output does not satisfy `@tsconfig/strictest`; the app reads its declarations and keeps the
  strictest settings.
- **Domain APIs, generated too.** `scripts/generate-domains.ts` writes one class per backend module (OpenAPI tag) into
  `src/api/domains/`, each extending `BaseApi` with one method per operation, named after its `operationId`: path
  parameters first, then the query or the body. `StreamyApi` composes them (`api.playlists.getPlaylist(id)`). They are
  generated because every method is the same one line, and writing 134 of them by hand is what jscpd forbids.
- **Configured once.** `VITE_API_BASE_URL` sets where the API is; the app refuses to start without a valid one.
  `.env.development` points it at `/api`, which the dev server proxies to the backend on `localhost:8080`.
- **Wrapped, never called directly.** `createApiClient` builds the one HTTP client (base URL, bearer token, fetch).
  `BaseApi` owns it, and each domain API extends `BaseApi` and calls `this.send(operation, options)`, which resolves to
  the response's data. It rejects with an `ApiError` (status and body) for a non-2xx response, a `ZodError` for a
  request or response the spec does not allow, and fetch's own error when no response arrived.
