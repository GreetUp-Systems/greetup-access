# Access API (SPEC-013 §6). Built from the repository root:
#   docker build -f apps/api/Dockerfile .
# Before each deploy: node node_modules/@access/database/scripts/release.mjs (roles and migrations).
FROM node:22-bookworm-slim AS base
# Prisma's engine needs OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
COPY . .
# "access" is the root package: the TypeScript and dotenv commands of the builds live there.
RUN pnpm install --frozen-lockfile --filter access --filter "@access/api..."
RUN pnpm --filter "@access/api..." build
# Only the compiled code and the production dependencies go on; the Prisma client is generated again
# because it lives inside the installed packages.
RUN pnpm --filter @access/api deploy --prod /app \
  && cd "$(realpath /app/node_modules/@access/database)" \
  && node "$(node -p 'require.resolve("prisma/build/index.js")')" generate --schema prisma/schema.prisma

FROM base
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app .
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
