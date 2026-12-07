# Portable container for the RoleReady API (same Hono app as the Vercel function).
# Build from the repository root:  docker build -f backend/Dockerfile -t roleready-api .
# Run:                             docker run --env-file backend/.env.local -p 8787:8787 roleready-api

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --include-workspace-root=false --no-audit --no-fund
COPY tsconfig.base.json ./
COPY shared shared
COPY backend backend
RUN npm run build --workspace backend

# The esbuild bundle is self-contained, so the runtime image needs no node_modules at all.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=8787
WORKDIR /app
COPY --from=build --chown=node:node /app/backend/dist/node.js backend/dist/node.js
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "backend/dist/node.js"]
