#!/usr/bin/env bash
# Keeps one comment on the pull request with the latest CI result, passed or
# failed. Every run posts it afresh, so it sits beside the commit it is for,
# then deletes the earlier ones, found by the marker on their first line.
# Posting first means a failed post leaves the last result in place.
#
# Run by the workflow's report job once the gate jobs are done. Each gate job's
# result and report (scripts/ci/job-report.sh) come in through the environment,
# as <JOB>_RESULT and <JOB>_REPORT for quick, full and sast, never interpolated
# into a script; so do FORGEJO_TOKEN and TITLE_ONLY, true when only the title
# changed and commit-convention ran alone. The rest is the runner's standard
# environment. Outside a pull request it does nothing.
set -euo pipefail

marker='<!-- ci-report -->'
jobs=(quick full sast)

pr=$(jq -r '.pull_request.number // empty' "$GITHUB_EVENT_PATH")
[ -n "$pr" ] || exit 0
sha=$(jq -r '.pull_request.head.sha' "$GITHUB_EVENT_PATH")
api="${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}"
run_url="${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_NUMBER}"

call() {
	curl -sSf -H @<(printf 'Authorization: token %s\n' "$FORGEJO_TOKEN") \
		-H 'Content-Type: application/json' "$@"
}

overall=passed
for job in "${jobs[@]}"; do
	var="${job^^}_RESULT"
	case ${!var} in
	success | skipped) ;;
	failure) overall=failed ;;
	*) [ "$overall" = failed ] || overall='did not finish' ;;
	esac
done
case $overall in
passed) heading='✅ CI passed' ;;
failed) heading='❌ CI failed' ;;
*) heading='⚠️ CI did not finish' ;;
esac

body=$(
	printf '%s\n### %s\n\nFor %s, [run #%s](%s).\n' \
		"$marker" "$heading" "${sha:0:7}" "$GITHUB_RUN_NUMBER" "$run_url"
	if [ "${TITLE_ONLY:-false}" = true ]; then
		printf '\nOnly the title changed, so only the commit convention was checked: the other gates are as the last push left them.\n'
	fi
	for job in "${jobs[@]}"; do
		result_var="${job^^}_RESULT"
		report_var="${job^^}_REPORT"
		result=${!result_var}
		case $result in
		success) mark='✅' ;;
		failure) mark='❌' ;;
		skipped) mark='⏭️' ;;
		*) mark='⚠️' ;;
		esac
		printf '\n#### %s `%s`: %s\n\n' "$mark" "$job" "$result"
		if [ "$result" = skipped ] && [ "${TITLE_ONLY:-false}" = true ]; then
			echo 'Not run again for a new title.'
		elif [ "$result" = skipped ]; then
			echo 'Not run for a stacked pull request: it runs once this one targets main.'
		else
			printf '%s\n' "${!report_var:-No report: the job ended before writing one.}"
		fi
	done
)

new=$(call -X POST -d "$(jq -n --arg body "$body" '{body: $body}')" "$api/issues/$pr/comments" | jq -r .id)

# Every earlier comment that starts with the marker, across every page, read
# in full before any is deleted so the pages do not shift underneath.
old=()
page=1
while :; do
	comments=$(call "$api/issues/$pr/comments?page=$page&limit=50")
	[ "$(jq length <<<"$comments")" -gt 0 ] || break
	mapfile -t -O "${#old[@]}" old < <(jq -r --arg m "$marker" --argjson new "$new" \
		'.[] | select((.body | startswith($m)) and .id != $new) | .id' <<<"$comments")
	page=$((page + 1))
done
for id in "${old[@]}"; do
	call -X DELETE "$api/issues/comments/$id" >/dev/null
done
