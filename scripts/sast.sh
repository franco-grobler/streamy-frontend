#!/usr/bin/env bash
# The semgrep gate, run by `pnpm sast` and by CI's sast job.
#
# The repo's own rules live in .semgrep/, each beside a fixture of the same name
# (a .txt, so no linter reads it as code) whose `ruleid:` and `ok:` comments say
# what the rule must and must not match. Each rule is tested against its fixture
# first; then the rules and the registry's p/default scan the code, with the
# fixtures left out by .semgrepignore.
set -euo pipefail

for rule in .semgrep/*.yml; do
	semgrep --test --config "$rule" "${rule%.yml}.txt"
done

semgrep scan --config p/default --config .semgrep --error --metrics=off
