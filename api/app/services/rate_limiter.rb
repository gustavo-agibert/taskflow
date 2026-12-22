# Fixed-window counter on top of the Rails cache (Redis in development and
# production). Used for per-mutation limits that Rails' controller-level
# `rate_limit` cannot express, since every GraphQL call hits one action.
class RateLimiter
  Exceeded = Class.new(StandardError)

  class_attribute :store, default: nil

  def self.hit!(key, limit:, period:)
    cache = store || Rails.cache
    count = cache.increment("rate:#{key}", 1, expires_in: period)
    raise Exceeded if count && count > limit
  end
end
