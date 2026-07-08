# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# Single, root-level Dockerfile with build targets for both services.
#   docker build --target api -t concentrate-api .
#   docker build --target web -t concentrate-web .
# docker-compose selects the target per service.
# ─────────────────────────────────────────────────────────────────────────────

# ---- Base: install all workspace dependencies once ----
FROM node:20-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm ci

# ---- Build the API (TypeScript -> dist) ----
FROM base AS build-api
COPY tsconfig.base.json ./
COPY apps/api ./apps/api
RUN npm run build --workspace apps/api

# ---- Build the web app (Next.js standalone) ----
FROM base AS build-web
# Baked into the client bundle. Empty string => same-origin relative requests
# (recommended behind the nginx reverse proxy).
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/web ./apps/web
RUN npm run build --workspace apps/web

# ---- API runtime ----
FROM node:20-alpine AS api
WORKDIR /app/apps/api
ENV NODE_ENV=production
COPY --from=base /app/node_modules /app/node_modules
COPY --from=build-api /app/apps/api/dist ./dist
COPY apps/api/package.json ./package.json
EXPOSE 4000
CMD ["node", "dist/index.js"]

# ---- Web runtime (Next.js standalone server) ----
FROM node:20-alpine AS web
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=build-web /app/apps/web/.next/standalone ./
COPY --from=build-web /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build-web /app/apps/web/public ./apps/web/public
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
