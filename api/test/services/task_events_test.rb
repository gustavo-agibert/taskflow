require "test_helper"

class TaskEventsTest < ActiveSupport::TestCase
  def capture_triggers
    calls = []
    TaskflowSchema.subscriptions.define_singleton_method(:trigger) { |*args, **opts| calls << [ args, opts ] }
    yield
    calls
  ensure
    TaskflowSchema.subscriptions.singleton_class.remove_method(:trigger)
  end

  test "publishes to the owner's scope" do
    calls = capture_triggers { TaskEvents.publish(:completed, tasks(:groceries)) }

    (name, args, payload), opts = calls.sole
    assert_equal [ :task_events, {} ], [ name, args ]
    assert_equal({ kind: :completed, task: tasks(:groceries), after: nil }, payload)
    assert_equal users(:one), opts[:scope]
  end

  test "rejects unknown kinds" do
    assert_raises(ArgumentError) { TaskEvents.publish(:exploded, tasks(:groceries)) }
  end

  test "never fails the caller when delivery fails, but says so in the log" do
    TaskflowSchema.subscriptions.define_singleton_method(:trigger) { |*, **| raise Redis::CannotConnectError }
    log = StringIO.new
    Rails.logger.broadcast_to(Logger.new(log))

    assert_nothing_raised { TaskEvents.publish(:deleted, tasks(:groceries)) }
    assert_match "not delivered", log.string
  ensure
    TaskflowSchema.subscriptions.singleton_class.remove_method(:trigger)
    Rails.logger.stop_broadcasting_to(Rails.logger.broadcasts.last) if Rails.logger.respond_to?(:broadcasts)
  end
end
