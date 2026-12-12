# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

# Vite bakes env vars into the static bundle at build time, so the backend
# URL, Clerk publishable key and Sentry DSN must be known when the image is
# built (passed as --build-arg in CI).
ARG VITE_API_URL
ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_SENTRY_DSN
ARG VITE_RELEASE
ARG VITE_CF_ANALYTICS_TOKEN
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
ENV VITE_RELEASE=$VITE_RELEASE
ENV VITE_CF_ANALYTICS_TOKEN=$VITE_CF_ANALYTICS_TOKEN
RUN pnpm run build

# Unprivileged variant: runs as a non-root user, listening on a high port.
FROM nginxinc/nginx-unprivileged:1.28-alpine AS runner
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY nginx-security-headers.conf /etc/nginx/snippets/security-headers.conf

# Cloud Run sets $PORT at container start; the nginx image's entrypoint runs
# envsubst on templates/*.template into conf.d/ before nginx starts.
ENV PORT=8080
EXPOSE 8080
