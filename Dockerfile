# trixie has Python 3.13. The scanner can only read code its own Python understands, so keep this new.
FROM node:22-trixie-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends git python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY api/package*.json ./api/
RUN npm ci --prefix api

COPY web/package*.json ./web/
RUN npm ci --prefix web

# Pinned, so a new engine release never changes live results by itself.
# To upgrade: bump this, test locally, and note it in CHANGELOG.md.
ARG XVERBA_VERSION=0.11.4
RUN python3 -m venv /opt/xverba \
    && /opt/xverba/bin/pip install --no-cache-dir "x-verba==${XVERBA_VERSION}"

ENV PATH="/opt/xverba/bin:${PATH}"
ENV X_VERBA_BIN="/opt/xverba/bin/x-verba"

COPY . .

RUN npm --prefix api run build \
    && npm --prefix web run build

# After the builds, which need the development packages.
ENV NODE_ENV=production

EXPOSE 3001

# Scans clone untrusted repositories, so don't run them as root.
USER node

CMD ["npm", "--prefix", "api", "start"]
