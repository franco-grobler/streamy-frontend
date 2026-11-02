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

  | Script          | Does                                          |
  | --------------- | --------------------------------------------- |
  | `dev`           | Vite dev server                               |
  | `build`         | production build into `dist/`                 |
  | `preview`       | serve the production build                    |
  | `typecheck`     | `vue-tsc --build` over app, tests and config  |
  | `test`          | unit tests (Vitest, happy-dom)                |
  | `test:coverage` | unit tests, failing below 100% coverage       |
  | `lint`          | oxlint, type-aware, every rule category       |
  | `lint:fix`      | oxlint's safe fixes                           |
  | `format`        | oxfmt for code, panache for Markdown, writing |
  | `format:check`  | both, failing on any unformatted file         |
  | `lint:css`      | stylelint over `.css` and `<style>` blocks    |
  | `lint:md`       | panache: broken references, heading hierarchy |
  | `duplication`   | jscpd: any clone of 30+ tokens fails          |
  | `knip`          | unused files, exports and dependencies        |
  | `spellcheck`    | typos (the binary comes from devbox)          |
  | `secrets`       | gitleaks over the full git history            |
  | `sast`          | semgrep with the `p/default` rules            |
  | `verify`        | every gate above, in the order CI reports     |

## Layout

```text
src/
  main.ts      entry: mounts the app with the router
  App.vue      the shell every page renders inside
  router/      route table and router factory
  views/       one component per route, loaded lazily
  styles/      global stylesheets
```

Tests sit next to the code they cover as `*.test.ts`.

## Linting

`.oxlintrc.json` turns on every oxlint category, nursery included, as errors, with type-aware rules from
oxlint-tsgolint. A rule is only switched off where it contradicts another rule, the formatter, TypeScript or a Vue
convention, and the config says why beside it. Inline `oxlint-disable` comments that suppress nothing fail the run. Code
in `src` imports through the `@/` alias only; a relative import (`./`, `../`) fails lint.

Beyond the linter:

- **Duplication.** jscpd fails on any clone of 30 tokens and 3 lines or more, including clones whose identifiers were
  renamed. Extract the shared code; never raise the threshold.
- **Dead code.** knip fails on unused files, exports, types and dependencies.
- **CSS.** stylelint's standard config, plus no IDs, no `!important`, no named colours and a specificity cap. A
  `stylelint-disable` must say why (`-- reason`), and one that disables nothing fails.

## Dependency policy

Versions in `package.json` are exact. pnpm will not resolve a release younger than a week (`minimumReleaseAge` in
`pnpm-workspace.yaml`): a compromised release is usually caught within days.

## CI

`.forgejo/workflows/ci.yml` runs on every pull request (including a retitle) and on `main`: one job per gate script, so
a failure names its gate and the others still report, plus typos, gitleaks and semgrep. The tool versions in it equal
the `devbox.json` pins: change them together. `devbox run -- pnpm verify` runs the same gates locally.

## Commits

Conventional Commits, enforced by [committed](https://github.com/crate-ci/committed) with the rules in `committed.toml`:
from the commit-msg hook, against the pull request title (the subject a squash merge lands), and against the commit that
lands on `main`. Scopes are listed in `committed.toml`; add one in the change that creates the area it names.

The pre-push hook runs `pnpm verify`. Hooks are a convenience: CI is the gate.
