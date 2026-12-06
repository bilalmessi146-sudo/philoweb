# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# 1) Build the backend (TypeScript) and the frontend (Vite) in one stage.
# ---------------------------------------------------------------------------
FROM node:20-bookworm AS build

WORKDIR /app
ENV npm_config_fund=false \
    npm_config_audit=false

# Install dependencies first so Docker can cache this layer.
COPY package.json package-lock.json ./
COPY packages/backend/package.json packages/backend/package.json
COPY packages/frontend/package.json packages/frontend/package.json
RUN npm ci

# Build everything.
COPY . .
RUN npm run build \
 && npm prune --omit=dev

# ---------------------------------------------------------------------------
# 2) Small runtime image: Node + compiled backend + built frontend only.
# ---------------------------------------------------------------------------
FROM node:20-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=4000

WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages/backend/package.json ./packages/backend/package.json
COPY --from=build /app/packages/backend/dist ./packages/backend/dist
COPY --from=build /app/packages/frontend/dist ./packages/frontend/dist

# Persistent locations (mounted as volumes by docker-compose).
RUN mkdir -p /app/data /app/uploads

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:4000/api/health || exit 1

CMD ["node", "packages/backend/dist/index.js"]
