#!/usr/bin/env bash
# Regenerates src/api/generated from openapi/streamy.yaml.
#
# openapi-ts formats its output with oxfmt (postProcess in
# openapi-ts.config.ts), and this runs oxfmt once more: oxfmt 0.74 rewraps
# JSDoc against the indentation it has just changed, so it only settles on the
# second pass. Without it, `format:check` fails on freshly generated code.
set -euo pipefail

openapi-ts
oxfmt src/api/generated
