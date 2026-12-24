# syntax=docker/dockerfile:1
# One image for the whole app: Rails serves the API, Action Cable and the
# built React app from one origin, so the session cookie stays first-party
# (see docs/adr/0002-cookie-sessions.md) and no CORS setup is needed.
#
#   docker build -t taskflow .
#   docker run -p 3000:3000 -e DATABASE_URL=... -e REDIS_URL=... -e SECRET_KEY_BASE=... taskflow

ARG RUBY_VERSION=3.4.13
ARG NODE_VERSION=24.24.0

# --- The React app --------------------------------------------------------
FROM node:${NODE_VERSION}-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
# Optional error reporting in the browser (see web/src/lib/sentry.ts).
ARG VITE_SENTRY_DSN
RUN npm run build

# --- Ruby base --------------------------------------------------------------
FROM ruby:${RUBY_VERSION}-slim AS base
WORKDIR /rails
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y curl libjemalloc2 libpq5 libyaml-0-2 && \
    rm -rf /var/lib/apt/lists/*
# DEPLOYED: config/environments/e2e.rb refuses to boot where it's set.
ENV RAILS_ENV=production \
    DEPLOYED=1 \
    BUNDLE_DEPLOYMENT=1 \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_WITHOUT="development:test" \
    LD_PRELOAD=libjemalloc.so.2

# --- Gems and app code ------------------------------------------------------
FROM base AS build
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y build-essential git libpq-dev libyaml-dev pkg-config && \
    rm -rf /var/lib/apt/lists/*
COPY api/Gemfile api/Gemfile.lock ./
RUN bundle install && \
    rm -rf ~/.bundle/ "${BUNDLE_PATH}"/ruby/*/cache "${BUNDLE_PATH}"/ruby/*/bundler/gems/*/.git && \
    bundle exec bootsnap precompile --gemfile
COPY api/ ./
RUN bundle exec bootsnap precompile app/ lib/

# --- Final image ------------------------------------------------------------
FROM base
COPY --from=build "${BUNDLE_PATH}" "${BUNDLE_PATH}"
COPY --from=build /rails /rails
# Hashed assets (and favicon) go to public/, served by Rails with long
# caching; index.html goes elsewhere so it's served uncached (SpaController).
COPY --from=web /web/dist /rails/public
RUN mkdir -p spa && mv public/index.html spa/index.html && \
    groupadd --system --gid 1000 rails && \
    useradd rails --uid 1000 --gid 1000 --create-home --shell /bin/bash && \
    chown -R rails:rails db log storage tmp
USER 1000:1000

EXPOSE 3000
ENTRYPOINT ["/rails/bin/docker-entrypoint"]
CMD ["./bin/rails", "server"]
