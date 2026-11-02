#!/usr/bin/env bash
# Copies the backend's bundled OpenAPI document into openapi/streamy.yaml and
# records where it came from in openapi/SOURCE. Run it, then
# `pnpm generate:api`, and commit both files.
#
#   scripts/sync-openapi.sh <backend ref>     e.g. main, or a branch or commit
#
# The spec is vendored rather than fetched at build time: this Forgejo serves
# nothing anonymously, so CI could not fetch it, and a vendored copy makes
# every API change a reviewable diff in this repository.
set -euo pipefail

ref=${1:?usage: scripts/sync-openapi.sh <backend ref>}
backend=ssh://git@git.apps.lab.bamboo.grobler.fyi/franco-grobler/streamy-backend.git
spec=docs/api/openapi.yaml

root=$(git rev-parse --show-toplevel)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git -C "$tmp" init -q
git -C "$tmp" fetch -q --depth 1 "$backend" "$ref"
commit=$(git -C "$tmp" rev-parse FETCH_HEAD)
git -C "$tmp" show "FETCH_HEAD:$spec" >"$root/openapi/streamy.yaml"
# Formatted like every other file here, so a sync's diff is the API's change and nothing else.
(cd "$root" && pnpm exec oxfmt openapi/streamy.yaml)
printf '%s %s %s\n' "$backend" "$spec" "$commit" >"$root/openapi/SOURCE"

echo "openapi/streamy.yaml is now $spec at $commit ($ref)."
