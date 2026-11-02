#!/usr/bin/env bash
# Regenerates src/api/generated (Hey API's SDK) and src/api/domains (the domain
# APIs, scripts/generate-domains.ts) from openapi/streamy.yaml.
#
# openapi-ts formats its output with oxfmt (postProcess in
# openapi-ts.config.ts), and this runs oxfmt once more: oxfmt 0.74 rewraps
# JSDoc against the indentation it has just changed, so it only settles on the
# second pass. Without it, `format:check` fails on freshly generated code.
# (The domains' first pass is the one below the generator; it settles there.)
set -euo pipefail

openapi-ts
node scripts/generate-domains.ts
oxfmt src/api/generated src/api/domains
