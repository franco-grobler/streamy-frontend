#!/usr/bin/env bash
# Gives a CI job devbox, and through it every tool devbox.lock pins, so CI
# runs what `devbox run -- pnpm verify` runs locally.
#
# Nothing is installed: the runner mounts builder's Nix store read-only at
# /nix in every job, and its daemon fetches what is missing, once, into that
# store (homelab-infra ADR 0038). devbox itself comes from there too, by its
# store path: devbox 0.18.4 from the nixpkgs revision devbox.lock resolves
# against, already built on cache.nixos.org, so nothing is evaluated for it.
set -euo pipefail

devbox=/nix/store/dnmamsmb7mk6kxpvccr5sxid6g04c5zf-devbox-0.18.4

# Fails here, not halfway through, on a runner without the store.
if [ ! -S /nix/var/nix/daemon-socket/socket ]; then
	echo 'error: no Nix daemon at /nix: this runner does not mount the Nix store.' >&2
	exit 1
fi
export PATH="/nix/var/nix/profiles/default/bin:$PATH"

nix-store --realise "$devbox" --add-root /tmp/devbox >/dev/null

# devbox hands GITHUB_TOKEN to Nix as its github.com access token. Here the
# runner sets it to this job's Forgejo token, which GitHub refuses (401) when
# Nix downloads nixpkgs, so every devbox call goes through a wrapper without
# it. Nothing devbox runs needs it: a failure comment uses FORGEJO_TOKEN.
mkdir -p /tmp/devbox-ci
cat >/tmp/devbox-ci/devbox <<'WRAPPER'
#!/bin/sh
unset GITHUB_TOKEN
exec /tmp/devbox/bin/devbox "$@"
WRAPPER
chmod +x /tmp/devbox-ci/devbox

printf '%s\n' /nix/var/nix/profiles/default/bin /tmp/devbox-ci >>"$GITHUB_PATH"
/tmp/devbox-ci/devbox install
