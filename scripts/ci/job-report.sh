#!/usr/bin/env bash
# Writes this job's part of the pull request's CI comment to the step output
# `report`, as Markdown: a line per gate, then the end of each failed gate's
# output, from what scripts/ci/gate.sh recorded. The workflow's report job
# puts the parts together (scripts/ci/pr-report.sh).
#
# Forgejo serves job logs only to a signed-in browser, so without the output
# in the comment a failure is invisible to anyone reading the pull request
# through the API, agents included.
set -euo pipefail

results=/tmp/gates/results
lines=60
# A log could hold any fixed delimiter; this one it cannot predict.
delimiter="REPORT_$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')"

{
	echo "report<<$delimiter"
	if [ ! -s "$results" ]; then
		echo 'Failed in setup, before any gate ran: the job log on Forgejo has why.'
	else
		while IFS=$'\t' read -r gate result _; do
			if [ "$result" = pass ]; then mark='✅'; else mark='❌'; fi
			printf -- '- %s `%s`\n' "$mark" "$gate"
		done <"$results"
		while IFS=$'\t' read -r gate result log; do
			[ "$result" = fail ] || continue
			printf '\n<details open><summary><code>%s</code>, last %s lines of its output</summary>\n\n```text\n' \
				"$gate" "$lines"
			# Colour codes would show as text.
			tail -n "$lines" "$log" | sed 's/\x1b\[[0-9;]*[A-Za-z]//g'
			printf '```\n\n</details>\n'
		done <"$results"
	fi
	echo "$delimiter"
} >>"$GITHUB_OUTPUT"
