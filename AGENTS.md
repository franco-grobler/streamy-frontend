# Agent notes

- Run every tool through devbox: `devbox run -- pnpm <script>`. Nothing is installed globally.
- Exact versions only; pnpm refuses releases younger than a week, so pick one that is older.
- Routes are referenced by name (`RouteName` in `src/router/routes.ts`), never by path string.
- Views are lazy-loaded from the route table.
- Tests live beside the code as `*.test.ts`, and coverage must stay at 100%: test behaviour, not lines.
- Import from `src` through the `@/` alias (`@/router/routes`), never by relative path.
- Never weaken `.oxlintrc.json` to get past a finding: fix the code. A rule may only be turned off where it contradicts
  another rule, the formatter, TypeScript or Vue, with the reason beside it.
- Duplication (jscpd) and dead code (knip) fail the build: extract shared code, delete unused exports.
- Styles use semantic tokens from `src/styles/tokens.css` only. Need a value that is not there? Add a semantic token
  (backed by a primitive for colours) in the same change; never write a literal.
- Name an HTTP status by importing it from `@/api/http-status`, never as a local constant; the `http-status` semgrep
  rule in `.semgrep/` fails `pnpm sast` otherwise. A check of an API error's status is a predicate from
  `@/api/api-error`, such as `isNotFound(error)`; add one there for a new status.
- Never import from `src/api/generated` outside `src/api`: go through a domain API that extends `BaseApi`.
- Never edit `openapi/streamy.yaml`, `src/api/generated` or `src/api/domains` by hand:
  `scripts/sync-openapi.sh <backend ref>`, then `pnpm generate:api`, and commit both.
- Write without em or en dashes (U+2014, U+2013): a comma, colon, parentheses or a new sentence instead, and a middle
  dot to separate parts of a title. `pnpm dashes` fails on them anywhere, generated code included.
