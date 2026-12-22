require "test_helper"

class RateLimiterTest < ActiveSupport::TestCase
  setup { RateLimiter.store = ActiveSupport::Cache::MemoryStore.new }
  teardown { RateLimiter.store = nil }

  test "allows hits up to the limit, then raises" do
    3.times { RateLimiter.hit!("k", limit: 3, period: 1.minute) }

    assert_raises(RateLimiter::Exceeded) { RateLimiter.hit!("k", limit: 3, period: 1.minute) }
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
end
