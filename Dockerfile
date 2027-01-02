# tagpin as Railway builds and runs it (docs/railway.md). pr.yml builds it too, and runs the checks a
# deploy does.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# the commit, for the footer and /api/health (version.js)
ARG RAILWAY_GIT_COMMIT_SHA
ENV RAILWAY_GIT_COMMIT_SHA=$RAILWAY_GIT_COMMIT_SHA NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev && rm -rf .next/cache

FROM node:24-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app ./
USER node
# node itself, not npm, so it gets the host's signal to stop. It listens on $PORT.
CMD ["node", "node_modules/next/dist/bin/next", "start"]
