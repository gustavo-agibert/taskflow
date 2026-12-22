# Error tracking, off unless SENTRY_DSN is set (so local, test and CI runs
# never send anything). No personal data: only the user's numeric ID, set
# per request in GraphqlController#execute, and SentryPrivacy strips request
# bodies, variables and cookies from every report and breadcrumb.
if ENV["SENTRY_DSN"].present?
  Sentry.init do |config|
    config.dsn = ENV["SENTRY_DSN"]
    config.environment = ENV.fetch("SENTRY_ENVIRONMENT", Rails.env)
    config.release = ENV["GIT_SHA"].presence
    # Outgoing HTTP calls only: ActiveSupport breadcrumbs carry request params.
    config.breadcrumbs_logger = [ :http_logger ]
    config.send_default_pii = false
    config.before_send = SentryPrivacy.method(:scrub_event)
    config.before_breadcrumb = SentryPrivacy.method(:scrub_breadcrumb)
    # Performance tracing is opt-in and sampled; errors are always sent.
    config.traces_sample_rate = ENV.fetch("SENTRY_TRACES_SAMPLE_RATE", "0").to_f
    # Business outcomes, not bugs: don't page anyone for them.
    config.excluded_exceptions += [ "RateLimiter::Exceeded" ]
  end
end
