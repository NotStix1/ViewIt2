# syntax=docker/dockerfile:1

# ---- Base (ESM-compatible) ----
FROM node:20-alpine AS base
WORKDIR /app

# ---- Deps (prod only for runtime preview) ----
FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---- Build (needs dev deps) ----
FROM base AS build
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund
# Build-time env for Vite (ARG - optional; defaults handled in code)
ARG VITE_API_BASE_URL
ARG VITE_FEATURE_MOCK
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_FEATURE_MOCK=${VITE_FEATURE_MOCK}
COPY . .
RUN npm run build

# ---- Runtime (vite preview) ----
FROM base AS runner
ENV NODE_ENV=production
# Use non-root user
RUN addgroup -S nodegroup && adduser -S nodeuser -G nodegroup
USER nodeuser
# Only what we need: prod deps to run vite preview, sources not required
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

# Expose vite preview default (matches package.json preview port 4173)
EXPOSE 4173

# Healthcheck: vite preview returns 200 on /
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -qO- http://localhost:4173/ > /dev/null || exit 1

CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0"]