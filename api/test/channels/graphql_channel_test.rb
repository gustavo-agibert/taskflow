require "test_helper"

class GraphqlChannelTest < ActionCable::Channel::TestCase
  SUBSCRIBE = "subscription { taskEvents { kind afterId task { id title } } }"

  # The test stub records streams but never confirms them; Redis does,
  # once its SUBSCRIBE succeeds. This confirms each one at once.
  CONFIRM_AT_ONCE = Module.new do
    def stream_from(...)
      super.tap { ensure_confirmation_sent }
    end
  end

  def subscribe(...)
    super.tap { subscription.singleton_class.prepend(CONFIRM_AT_ONCE) unless @slow_redis }
  end

  setup do
    @user = users(:one)
    stub_connection current_user: @user, current_session: @user.sessions.create!
    subscribe
  end

  test "subscribes to the signed-in user's task events" do
    perform :execute, "query" => SUBSCRIBE

    assert transmissions.last["more"]
    assert_nil transmissions.last.dig("result", "errors")
    # Events are routed per user: the stream is keyed by the user's GlobalID.
    assert(subscription.streams.any? { _1.include?("taskEvents") && _1.include?(@user.to_gid_param) }, subscription.streams.inspect)
  end

  test "refuses queries and mutations, which must go through POST /graphql" do
    perform :execute, "query" => "{ me { id } }"
    perform :execute, "query" => "mutation { signOut { success } }"

    transmissions.each do |message|
      assert_not message["more"]
      assert_equal "Only subscriptions are supported on this channel", message.dig("result", "errors", 0, "message")
    end
    assert @user.sessions.exists?, "the mutation must not have run"
  end

  test "replies only once Redis confirms every new stream, so no event falls in a gap" do
    unsubscribe
    @slow_redis = true
    subscribe

    perform :execute, "query" => SUBSCRIBE
    assert_equal 2, subscription.streams.size # the subscription's and the event stream
    assert_nil transmissions.last, "replied before the streams were live"

    subscription.send(:ensure_confirmation_sent)
    assert_nil transmissions.last
    subscription.send(:ensure_confirmation_sent)
    assert transmissions.sole["more"]
  end

  def slow_subscribe
    unsubscribe
    @slow_redis = true
    subscribe
  end

  def confirm = subscription.send(:ensure_confirmation_sent)

  test "marks the subscribe reply as an acknowledgement" do
    perform :execute, "query" => SUBSCRIBE
    assert transmissions.last["ack"]
  end

  test "counts a confirmation whose stream was stopped meanwhile" do
    slow_subscribe
    perform :execute, "query" => SUBSCRIBE
    subscription.stop_all_streams

    2.times { confirm }
    assert transmissions.sole["more"], "the reply was stuck"
  end

  test "a later reply waits for every stream requested before it" do
    slow_subscribe
    perform :execute, "query" => SUBSCRIBE
    perform :execute, "query" => SUBSCRIBE.sub("title", "title completed")
    assert_equal 4, subscription.streams.size

    2.times { confirm }
    assert_equal 1, transmissions.size, "only the first is live yet"
    2.times { confirm }
    assert_equal 2, transmissions.size
  end

  test "replies anyway if Redis never confirms" do
    slow_subscribe
    perform :execute, "query" => SUBSCRIBE
    entry = subscription.instance_variable_get(:@pending_replies).sole
    entry[:timer].cancel

    subscription.send(:reply_overdue, entry)
    assert transmissions.sole["more"]
  end

  test "drops waiting replies when the channel closes" do
    slow_subscribe
    perform :execute, "query" => SUBSCRIBE
    entry = subscription.instance_variable_get(:@pending_replies).sole
    unsubscribe

    assert_not entry[:timer].pending?, "the timeout was not cancelled"
    2.times { confirm }
    subscription.send(:reply_overdue, entry)
    assert_empty transmissions
  end

  def last_error = transmissions.last.dig("result", "errors", 0, "message")

  test "accepts variables as a JSON string, and reports malformed ones" do
    perform :execute, "query" => SUBSCRIBE, "variables" => "{}"
    assert transmissions.last["more"]

    perform :execute, "query" => SUBSCRIBE, "variables" => "{not json"
    assert_equal "Variables must be a JSON object", last_error
    perform :execute, "query" => SUBSCRIBE, "variables" => "[1]"
    assert_equal "Variables must be a JSON object", last_error
  end

  test "refuses the same subscription twice" do
    2.times { perform :execute, "query" => SUBSCRIBE }

    assert_equal "Already subscribed", last_error
  end

  test "caps subscriptions per channel" do
    GraphqlChannel::MAX_SUBSCRIPTIONS_PER_CHANNEL.times { |i| perform :execute, "query" => "subscription S#{i} { taskEvents { kind } }" }
    assert(transmissions.all? { _1["more"] })

    perform :execute, "query" => "subscription Extra { taskEvents { kind } }"
    assert_equal "Too many subscriptions on this channel", last_error
  end

  test "rate-limits execute per user" do
    RateLimiter.singleton_class.alias_method :original_hit!, :hit!
    RateLimiter.define_singleton_method(:hit!) { |*, **| raise RateLimiter::Exceeded }
    perform :execute, "query" => SUBSCRIBE

    assert_equal "RATE_LIMITED", transmissions.last.dig("result", "errors", 0, "extensions", "code")
  ensure
    RateLimiter.singleton_class.alias_method :hit!, :original_hit!
  end

  test "caps channels per connection" do
    unsubscribe
    connection.subscriptions.define_singleton_method(:identifiers) { Array.new(GraphqlChannel::MAX_CHANNELS_PER_CONNECTION + 1) }
    subscribe

    assert subscription.rejected?
  end

  test "closes the socket once its session is gone" do
    closed = []
    connection.define_singleton_method(:close) { |**opts| closed << opts }

    subscription.send(:verify_session!)
    assert_empty closed

    Session.where(id: connection.current_session.id).delete_all # like the expiry purge: no callbacks
    subscription.send(:verify_session!)
    assert_equal [ { reason: "unauthorized", reconnect: false } ], closed
  end

  test "never delivers one user's events to another" do
    perform :execute, "query" => SUBSCRIBE
    mine = subscription.streams.find { _1.include?("taskEvents") }
    theirs = mine.sub(@user.to_gid_param, users(:two).to_gid_param)

    assert_no_broadcasts(theirs) { TaskEvents.publish(:completed, tasks(:groceries)) }
    assert_broadcasts(mine, 1) { TaskEvents.publish(:completed, tasks(:groceries)) }
  end

  test "drops its subscriptions when the socket closes" do
    perform :execute, "query" => SUBSCRIBE

    assert_difference -> { TaskflowSchema.subscriptions.instance_variable_get(:@subscriptions).size }, -1 do
      unsubscribe
    end
  end

  test "keeps cleaning up past a failed delete" do
    perform :execute, "query" => SUBSCRIBE
    perform :execute, "query" => "subscription Other { taskEvents { kind } }"
    deleted = []
    TaskflowSchema.subscriptions.define_singleton_method(:delete_subscription) { |id| deleted << id; raise "boom" if deleted.one? }
    unsubscribe

    assert_equal 2, deleted.size
  ensure
    TaskflowSchema.subscriptions.singleton_class.remove_method(:delete_subscription)
  end
end
