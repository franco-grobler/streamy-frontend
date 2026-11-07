#!/usr/bin/env bash
# Fails on an em or en dash (U+2014, U+2013) in any tracked file, generated
# ones included: their text comes from the backend's OpenAPI document, which is
# written without them too. Reword with a comma, colon, parentheses or a new
# sentence; a title separator is a middle dot.
set -euo pipefail

if git grep -n -P '[\x{2013}\x{2014}]'; then
	echo 'Reword the em or en dashes (U+2014, U+2013) above.' >&2
	exit 1
fi
