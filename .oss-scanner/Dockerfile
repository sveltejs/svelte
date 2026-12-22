# OSS Scanner build of Svelte.
#
# The scanner builds this with the Svelte checkout as the build context, so `COPY . /src` puts the
# repository at /src. Network access is available during this build and disabled during scanning, so
# pnpm, workspace dependencies, and Playwright Chromium are fetched here.
FROM node:24-bookworm

ENV DEBIAN_FRONTEND=noninteractive \
    CI=true \
    COREPACK_HOME=/opt/corepack \
    PLAYWRIGHT_BROWSERS_PATH=/opt/playwright

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates git python3 \
    && rm -rf /var/lib/apt/lists/*

# Scanner contract: the checkout lives inside the image at /src.
COPY . /src
WORKDIR /src

# Enable corepack and cache the pnpm version pinned by "packageManager" in package.json while online.
RUN (command -v corepack >/dev/null || npm i -g corepack) \
    && corepack enable \
    && pnpm --version

RUN pnpm install --frozen-lockfile

# Install Chromium and its system libraries for runtime-browser tests and browser-level PoC verification.
RUN pnpm exec playwright install --with-deps chromium

# Build packages/svelte (compiler bundle, generated messages, types, treeshakeability check).
RUN pnpm build

# Run a fast subset of tests so we know the image works offline; do not let test failures abort the build.
RUN pnpm test server-side-rendering hydration || echo "WARNING: smoke tests reported failures"
