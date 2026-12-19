# SALESDOC API — Railway / Docker (Fastify + Prisma)
# ─── Stage 1: Builder ────────────────────────────────────────
FROM node:22-bookworm-slim AS builder

RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY vendor/plans-proposal ./vendor/plans-proposal
RUN test -f vendor/plans-proposal/dist/index.js

ENV DATABASE_URL="postgresql://buildtime:buildtime@127.0.0.1:5432/buildtime?schema=public"

RUN npm ci --ignore-scripts

COPY tsconfig.json prisma.config.ts ./
COPY src ./src
COPY shared ./shared

RUN npx prisma generate && npx tsc -p tsconfig.json
RUN test -f dist/src/index.js

# ─── Stage 2: Production ─────────────────────────────────────
FROM node:22-bookworm-slim AS production

# daily-report SVG→PNG: Cyrillic/Latin matn uchun shrift + fontconfig
RUN apt-get update && apt-get install -y openssl ca-certificates fontconfig fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY vendor/plans-proposal ./vendor/plans-proposal
RUN test -f vendor/plans-proposal/dist/index.js

ENV DATABASE_URL="postgresql://buildtime:buildtime@127.0.0.1:5432/buildtime?schema=public"

RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma
COPY prisma.config.ts ./prisma.config.ts
COPY shared ./shared
COPY assets ./assets
COPY data ./data
COPY scripts/docker-start.sh ./scripts/docker-start.sh
# Windows checkout CRLF bo‘lsa ham Linux shebang ishlashi uchun
RUN sed -i 's/\r$//' scripts/docker-start.sh && chmod +x scripts/docker-start.sh

RUN mkdir -p uploads tmp && chown -R node:node /app

ENV NODE_ENV=production
# Ish mintaqasi UTC+5 (O‘zbekiston) — cron/log/Date local
ENV TZ=Asia/Tashkent

USER node

EXPOSE 4000

# Absolute path + sh: node image docker-entrypoint otherwise prepends `node` for
# relative CMD paths (command -v ./scripts/... is empty) and crashes on the .sh file.
CMD ["sh", "/app/scripts/docker-start.sh"]
