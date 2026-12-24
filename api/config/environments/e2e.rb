# End-to-end environment used by Cypress (locally and in CI).
#
# Starts from the test environment (isolated database, deterministic
# settings) but behaves like a real deployment where it matters for a
# browser: Action Cable goes through Redis so subscriptions reach other
# processes, jobs actually run, and request-forgery protection is on.
require_relative "test"

# Never let this environment (dummy secret, relaxed rate limits) be deployed.
# DEPLOYED for any host; RENDER is set by Render itself on every service.
if ENV["DEPLOYED"].present? || ENV["RENDER"].present?
  raise "RAILS_ENV=e2e is for local and CI test runs only"
end

Rails.application.configure do
  config.eager_load = true
  config.cache_store = :redis_cache_store, { url: ENV.fetch("REDIS_CACHE_URL", "redis://localhost:6379/2") }
  config.active_job.queue_adapter = :async
  config.action_controller.allow_forgery_protection = true

  # Each spec signs up a fresh user from 127.0.0.1, so the real limits
  # (10 sign-ups an hour per IP) would trip after a few local runs. The
  # limiter still runs; it's just roomier.
  config.x.rate_limit_multiplier = 100

  # Throwaway key: this environment never holds real data.
  config.secret_key_base = "e2e-only-not-a-secret"
end
