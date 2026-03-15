# ─────────────────────────────────────────────
# Stage 1: Install dependencies
# ─────────────────────────────────────────────
FROM node:20-alpine AS deps

# Sharp requires build tools for native binaries
RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app

# Copy workspace manifests so pnpm can resolve workspace packages
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json

# Copy any workspace packages this API depends on
COPY packages/ ./packages/

RUN corepack enable pnpm && \
    pnpm install --frozen-lockfile --filter @inklog/api...

# ─────────────────────────────────────────────
# Stage 2: Build TypeScript
# ─────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules       ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages           ./packages

COPY apps/api/ ./apps/api/

WORKDIR /app/apps/api

RUN npx tsc --project tsconfig.json

# ─────────────────────────────────────────────
# Stage 3: Production image
# ─────────────────────────────────────────────
FROM node:20-alpine AS runner

# Runtime dependencies for Sharp
RUN apk add --no-cache libc6-compat vips-dev

ENV NODE_ENV=production

WORKDIR /app

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 inklog

# Copy only what's needed at runtime
COPY --from=builder --chown=inklog:nodejs /app/apps/api/dist ./dist
COPY --from=deps    --chown=inklog:nodejs /app/apps/api/node_modules ./node_modules
COPY --from=deps    --chown=inklog:nodejs /app/node_modules/.pnpm    ./node_modules/.pnpm

# If workspace packages are bundled in node_modules they're already copied above.
# Copy their compiled output explicitly in case they are referenced as relative paths.
COPY --from=builder --chown=inklog:nodejs /app/packages ./packages

USER inklog

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3001/health || exit 1

CMD ["node", "dist/index.js"]
