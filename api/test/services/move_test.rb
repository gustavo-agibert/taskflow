require "test_helper"

module Tasks
  class MoveTest < ActiveSupport::TestCase
    def order = users(:one).tasks.kept.ordered_by(:manual).map(&:title)

    test "moves a task to the top when there is no target" do
      Move.call(task: tasks(:dentist), after: nil)

      assert_equal [ "Book dentist appointment", "Buy groceries", "Write quarterly report" ], order
    end

    test "moves a task directly after another" do
      Move.call(task: tasks(:groceries), after: tasks(:report))

      assert_equal [ "Write quarterly report", "Buy groceries", "Book dentist appointment" ], order
    end

    test "moving to the same place writes nothing" do
      assert_no_changes -> { Task.maximum(:updated_at) } do
        Move.call(task: tasks(:report), after: tasks(:groceries))
      end
    end

    test "returns dense positions" do
      Move.call(task: tasks(:dentist), after: tasks(:groceries))

      assert_equal [ 0, 1, 2 ], users(:one).tasks.kept.ordered_by(:manual).map(&:position)
    end

    test "refuses to move a task after itself" do
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:report)) }
    end

    test "refuses a target owned by someone else or deleted" do
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:foreign)) }
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:recent_trash)) }
    end
  end
end
