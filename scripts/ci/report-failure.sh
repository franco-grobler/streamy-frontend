#!/usr/bin/env bash
# Posts the end of a failed CI job's output as a pull request comment.
#
# Forgejo serves job logs only to a signed-in browser, so without this a
# failure is invisible to anyone reading the pull request through the API --
# agents included. Usage, from a step that runs `if: failure()`:
#
#   scripts/ci/report-failure.sh <job name> <log file>
#
# Only FORGEJO_TOKEN is passed in, and only to that step. The rest comes from
# the runner's standard environment: GITHUB_API_URL, GITHUB_REPOSITORY and the
# event payload at GITHUB_EVENT_PATH. Outside a pull request it does nothing.
set -euo pipefail

job=$1
log=$2
lines=80

# node is in every job image: it reads the payload and encodes the JSON.
pr=$(node -e 'const e = require(process.env.GITHUB_EVENT_PATH); process.stdout.write(String(e.pull_request?.number ?? ""))')
[ -n "$pr" ] || exit 0

body=$(
	printf '### `%s` failed\n\nLast %s lines of its output:\n\n```text\n' "$job" "$lines"
	tail -n "$lines" "$log" 2>/dev/null || echo "(no output was captured)"
	printf '```\n'
)

payload=$(BODY=$body node -e 'process.stdout.write(JSON.stringify({ body: process.env.BODY }))')

curl -sSf -X POST \
	-H "Authorization: token ${FORGEJO_TOKEN}" \
	-H 'Content-Type: application/json' \
	-d "$payload" \
	"${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/issues/${pr}/comments" >/dev/null
