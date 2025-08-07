# syntax=docker/dockerfile:1

# Base image (ESM-compatible)
FROM node:20-slim AS base
ENV NODE_ENV=production
WORKDIR /app

# Minimal system deps
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates curl && rm -rf /var/lib/apt/lists/*

# Install dependencies
FROM base AS deps
# Copy only lockfiles/package manifest for reproducible install
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund

# Build TypeScript
FROM base AS build
ENV NODE_ENV=development
# For building we need dev deps; reinstall including dev
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# Runtime image
FROM base AS runner
# Create non-root user
RUN useradd -m -u 1001 nodeuser
USER nodeuser

ENV NODE_ENV=production
# Only prod deps needed at runtime
COPY --from=deps /app/node_modules ./node_modules
# App artifacts
COPY --from=build /app/dist ./dist
COPY package.json ./

EXPOSE 3001

# Healthcheck hitting /health
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD curl -fsS http://localhost:3001/health || exit 1

CMD ["node", "dist/index.js"]