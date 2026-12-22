require "test_helper"

class RateLimiterTest < ActiveSupport::TestCase
  test "allows hits up to the limit, then raises" do
    3.times { RateLimiter.hit!("k", limit: 3, period: 1.minute) }

    assert_raises(RateLimiter::Exceeded) { RateLimiter.hit!("k", limit: 3, period: 1.minute) }
  end

  test "scales every limit by the configured multiplier" do
    Rails.configuration.x.rate_limit_multiplier = 3
    6.times { RateLimiter.hit!("scaled", limit: 2, period: 1.minute) }
    assert_raises(RateLimiter::Exceeded) { RateLimiter.hit!("scaled", limit: 2, period: 1.minute) }
  ensure
    Rails.configuration.x.rate_limit_multiplier = 1
  end

  test "counts keys independently" do
    3.times { RateLimiter.hit!("a", limit: 3, period: 1.minute) }

    assert_nothing_raised { RateLimiter.hit!("b", limit: 3, period: 1.minute) }
  end

  test "resets after the period" do
    3.times { RateLimiter.hit!("k", limit: 3, period: 1.minute) }

    travel 61.seconds do
      assert_nothing_raised { RateLimiter.hit!("k", limit: 3, period: 1.minute) }
    end
  end

  test "fails open, with a warning, when the cache is unavailable" do
    original = Rails.cache
    Rails.cache = ActiveSupport::Cache::NullStore.new # increment always returns nil

    assert_output_logged(/cache unavailable/) do
      assert_nothing_raised { 5.times { RateLimiter.hit!("k", limit: 1, period: 1.minute) } }
    end
  ensure
    Rails.cache = original
  end

  private

  def assert_output_logged(pattern)
    io = StringIO.new
    original = Rails.logger
    Rails.logger = ActiveSupport::Logger.new(io)
    yield
    assert_match pattern, io.string
  ensure
    Rails.logger = original
  end
end
