# Fixed-window counter on top of the Rails cache (Redis in development and
# production). Used for per-mutation limits that Rails' controller-level
# `rate_limit` cannot express, since every GraphQL call hits one action.
class RateLimiter
  Exceeded = Class.new(StandardError)

  def self.hit!(key, limit:, period:)
    limit *= multiplier
    count = Rails.cache.increment("rate:#{key}", 1, expires_in: period)

    # Fail open (an outage of the cache shouldn't lock every user out), but
    # loudly, so a broken limiter doesn't go unnoticed.
    if count.nil?
      Rails.logger.warn("[RateLimiter] cache unavailable, not limiting #{key}")
      return
    end

    raise Exceeded if count > limit
  end

  # For limits that count only some events (failed sign-ins): check before,
  # record after. `over?` reads without counting.
  def self.over?(key, limit:)
    Rails.cache.read("rate:#{key}", raw: true).to_i >= limit * multiplier
  end

  def self.record(key, period:)
    Rails.cache.increment("rate:#{key}", 1, expires_in: period)
  end

  # Scales every limit at once. 1 everywhere except the e2e environment,
  # where every Cypress run signs up from the same IP (see e2e.rb).
  def self.multiplier
    Rails.configuration.x.rate_limit_multiplier.presence || 1
  end
end
