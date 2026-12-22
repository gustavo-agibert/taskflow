# End-to-end environment used by Cypress (locally and in CI).
#
# Starts from the test environment (isolated database, deterministic
# settings) but behaves like a real deployment where it matters for a
# browser: Action Cable goes through Redis so subscriptions reach other
# processes, jobs actually run, and request-forgery protection is on.
require_relative "test"

Rails.application.configure do
  config.eager_load = true
  config.cache_store = :redis_cache_store, { url: ENV.fetch("REDIS_CACHE_URL", "redis://localhost:6379/2") }
  config.active_job.queue_adapter = :async
  config.action_controller.allow_forgery_protection = true

  # Throwaway key: this environment never holds real data.
  config.secret_key_base = "e2e-only-not-a-secret"
end
