# syntax=docker/dockerfile:1.7

# ---- Shared deps stage ----------------------------------------------------
# Installs the full dependency tree (including devDeps). Reused by builder
# and test stages so we only resolve npm packages once per build.
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# ---- Builder --------------------------------------------------------------
# Compiles TypeScript to dist/, then prunes devDeps so node_modules can be
# copied straight into the runtime image.
FROM deps AS builder
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---- Test image -----------------------------------------------------------
# Keeps devDeps and adds the test/ folder so `docker compose run --rm test`
# can execute the e2e suite against the compose-managed Postgres.
FROM deps AS test
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
COPY test ./test
CMD ["npm", "test"]

# ---- Runtime --------------------------------------------------------------
# Slim production image. Inherits the pruned node_modules + compiled dist
# from the builder stage. Runs as non-root.
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/main.js"]
