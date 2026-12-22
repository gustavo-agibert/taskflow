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
    calls = capture_triggers { TaskEvents.publish(:completed, tasks(:groceries), origin: "tab-1") }

    (name, args, payload), opts = calls.sole
    assert_equal [ :task_events, {} ], [ name, args ]
    assert_equal({ kind: :completed, task: tasks(:groceries), after_id: nil, origin: "tab-1" }, payload)
    assert_equal users(:one), opts[:scope]
  end

  test "sends the anchor of a move as an ID, which outlives the anchor" do
    anchor = tasks(:report)
    calls = capture_triggers { TaskEvents.publish(:moved, tasks(:groceries), after: anchor) }

    assert_equal TaskflowSchema.id_from_object(anchor, Types::TaskType, nil), calls.sole.first.last[:after_id]
  end

  test "waits for the transaction to commit, and drops the event on rollback" do
    calls = capture_triggers do
      ActiveRecord::Base.transaction(requires_new: true) do
        TaskEvents.publish(:created, tasks(:groceries))
        raise ActiveRecord::Rollback
      end
    end
    assert_empty calls

    calls = capture_triggers do
      ActiveRecord::Base.transaction(requires_new: true) do
        TaskEvents.publish(:created, tasks(:groceries))
        assert_empty calls, "published before the commit"
      end
    end
    assert_equal 1, calls.size
  end

  test "rejects unknown kinds" do
    assert_raises(ArgumentError) { TaskEvents.publish(:exploded, tasks(:groceries)) }
  end

  test "never fails the caller when delivery fails, but says so in the log" do
    TaskflowSchema.subscriptions.define_singleton_method(:trigger) { |*, **| raise "anything at all" }
    log = StringIO.new
    Rails.logger.broadcast_to(Logger.new(log))

    assert_nothing_raised { TaskEvents.publish(:deleted, tasks(:groceries)) }
    assert_match "not delivered", log.string
  ensure
    TaskflowSchema.subscriptions.singleton_class.remove_method(:trigger)
    Rails.logger.stop_broadcasting_to(Rails.logger.broadcasts.last) if Rails.logger.respond_to?(:broadcasts)
  end
end
