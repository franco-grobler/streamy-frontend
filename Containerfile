# The frontend as an image: the app as `pnpm build` makes it, served by Angie
# on Debian. Where it is deployed (homelab-infra's Streamy app), the Gateway
# sends /api to the backend and the storage buckets' paths to Garage, on the
# same host, so the page makes no cross-origin request and this image only
# serves files.
#
#   docker build -t streamy-frontend .

# --- build ------------------------------------------------------------------
FROM docker.io/library/node:24.12.0-trixie-slim@sha256:35876cf614d84f076fcd51792d2ebe8ef21663d785d52ef09c2e459b0b199efa AS build

WORKDIR /src

# package.json's packageManager pin, rather than whatever npm resolves.
RUN npm install --global --no-fund --no-audit pnpm@12.15.0

# The dependencies first, so their layer is rebuilt only when the lockfile is.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=cache,id=streamy-frontend-pnpm,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile

COPY . .

# Where the app finds the API: /api on its own origin, as on the dev server
# (.env.development). Vite builds it in, so it is set here, not at run time.
ARG VITE_API_BASE_URL=/api
RUN VITE_API_BASE_URL="$VITE_API_BASE_URL" pnpm run build

# --- run --------------------------------------------------------------------
FROM docker.io/library/debian:trixie-slim@sha256:a72b4433de1cf7d6bae0c4cee74d0547f58601a643b3375f070c51600d63b6b2

# Angie, from its own apt repository, the one version pinned. The repository
# is trusted for Angie's signing key alone, and the key only if its
# fingerprint is the one Angie's installation docs publish. angie's user is
# made first, with a fixed number, so Kubernetes can see the image does not
# run as root (runAsNonRoot needs a numeric user); the package keeps it.
ARG ANGIE_VERSION=1.12.4-1~trixie
ARG ANGIE_SIGNER_FINGERPRINT=EB8EAF3D4EF1B1ECF34865A2617AB978CB849A76
RUN set -eu; \
  groupadd --system --gid 101 angie; \
  useradd --system --uid 101 --gid angie --home-dir /var/cache/angie \
    --no-create-home --shell /usr/sbin/nologin angie; \
  apt-get update; \
  apt-get install -y --no-install-recommends ca-certificates curl gpg; \
  curl -fsSLo /tmp/angie.gpg https://angie.software/keys/angie-signing.gpg; \
  gpg --show-keys --with-colons /tmp/angie.gpg \
    | grep -q "^fpr:::::::::${ANGIE_SIGNER_FINGERPRINT}:"; \
  install -D -m 0644 /tmp/angie.gpg /etc/apt/keyrings/angie.gpg; \
  echo "deb [signed-by=/etc/apt/keyrings/angie.gpg] https://download.angie.software/angie/debian/13 trixie main" \
    >/etc/apt/sources.list.d/angie.list; \
  apt-get update; \
  apt-get install -y --no-install-recommends "angie=${ANGIE_VERSION}"; \
  apt-get purge -y --auto-remove curl gpg; \
  rm -rf /var/lib/apt/lists/* /tmp/angie.gpg /etc/angie/http.d/*

COPY deploy/angie.conf /etc/angie/angie.conf
COPY --from=build /src/dist /srv/streamy

USER 101:101
EXPOSE 8080
# -e: errors go to stderr from the first line, before the config is read.
CMD ["angie", "-e", "stderr", "-g", "daemon off;"]
