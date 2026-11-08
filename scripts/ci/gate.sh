#!/usr/bin/env bash
# Runs one CI gate as a step of a job that runs several, keeping its result
# and output for the job's report (scripts/ci/job-report.sh):
#
#   scripts/ci/gate.sh <gate name> <command> [args...]
#
# The output goes to /tmp/gates, outside the checkout so no later gate scans
# it, and a line naming the gate, whether it passed and its log is added to
# /tmp/gates/results. Standard input passes through to the command.
set -uo pipefail

gate=$1
shift
dir=/tmp/gates
mkdir -p "$dir"
log="$dir/${gate//[^A-Za-z0-9._-]/_}.log"

"$@" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}
if [ "$status" -eq 0 ]; then result=pass; else result=fail; fi
printf '%s\t%s\t%s\n' "$gate" "$result" "$log" >>"$dir/results"
exit "$status"
