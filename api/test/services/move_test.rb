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

    test "only renumbers the tasks between the old and new spot, reusing their positions" do
      tasks(:report).update_columns(position: 10)
      tasks(:dentist).update_columns(position: 20) # gaps, as soft-deletes leave them

      moved = Move.call(task: tasks(:dentist), after: tasks(:groceries))

      assert_equal({ "Buy groceries" => 0, "Book dentist appointment" => 10, "Write quarterly report" => 20 },
                   users(:one).tasks.kept.ordered_by(:manual).to_h { [ _1.title, _1.position ] })
      assert_equal [ tasks(:dentist), tasks(:report) ], moved
    end

    test "leaves tasks outside the moved range untouched" do
      assert_no_changes -> { tasks(:dentist).reload.position } do
        Move.call(task: tasks(:report), after: nil)
      end
    end

    test "falls back to dense positions when existing ones collide" do
      tasks(:report).update_columns(position: 0)

      Move.call(task: tasks(:dentist), after: nil)

      assert_equal [ 0, 1, 2 ], users(:one).tasks.kept.ordered_by(:manual).map(&:position)
    end

    test "after collisions, the whole list is renumbered, not just the moved slice" do
      tasks(:groceries).update_columns(position: 0)
      tasks(:report).update_columns(position: 0)
      tasks(:dentist).update_columns(position: 1)
      first, second, = users(:one).tasks.kept.ordered_by(:manual).to_a

      # A move that stays in place: renumbering only its slice would give the
      # second task 1, which the third task already has.
      Move.call(task: second, after: first)

      positions = users(:one).tasks.kept.ordered_by(:manual).map(&:position)
      assert_equal positions.uniq, positions, "duplicates left behind"
    end

    test "moves a task to the end" do
      Move.call(task: tasks(:groceries), after: tasks(:dentist))

      assert_equal [ "Write quarterly report", "Book dentist appointment", "Buy groceries" ], order
    end

    test "moves completed tasks like any other" do
      Move.call(task: tasks(:dentist), after: tasks(:groceries))

      assert_equal [ "Buy groceries", "Book dentist appointment", "Write quarterly report" ], order
    end

    test "returns only the tasks whose position changed" do
      moved = Move.call(task: tasks(:report), after: nil)

      assert_equal [ tasks(:report), tasks(:groceries) ], moved
    end

    test "fails cleanly if the target was deleted after it was loaded" do
      target = tasks(:report)
      Task.where(id: target.id).update_all(discarded_at: Time.current) # another tab deletes it

      assert_raises(Move::Error) { Move.call(task: tasks(:groceries), after: target) }
      assert_equal 0, tasks(:groceries).reload.position
    end

    test "fails cleanly if the moved task was deleted after it was loaded" do
      task = tasks(:groceries)
      Task.where(id: task.id).update_all(discarded_at: Time.current)

      assert_raises(Move::Error) { Move.call(task: task, after: tasks(:report)) }
    end

    # Prosopite only watches SELECTs: count every statement, writes too, so
    # a long drag stays a constant number of queries.
    test "a move costs the same number of queries however far it goes" do
      user = users(:one)
      40.times { |i| user.tasks.create!(title: "Filler #{i}") }
      bottom = user.tasks.kept.ordered_by(:manual).last
      second = user.tasks.kept.ordered_by(:manual).second

      Move.call(task: second, after: user.tasks.kept.ordered_by(:manual).third) # warm up caches
      near = count_queries { Move.call(task: second, after: nil) }
      far = count_queries { Move.call(task: bottom, after: nil) }

      assert_equal near, far, "query count grew with the distance moved"
      assert_equal 4, far, "lock, read the order, one UPDATE, read the moved rows"
      assert_equal bottom.id, user.tasks.kept.ordered_by(:manual).first.id
    end

    # The single UPDATE relies on every row reading the old values: two
    # neighbours exchanging positions is the tightest case.
    test "two neighbours swap positions in one statement" do
      groceries, report = tasks(:groceries).position, tasks(:report).position

      moved = Move.call(task: tasks(:groceries), after: tasks(:report))

      assert_equal [ tasks(:report).id, tasks(:groceries).id ], moved.map(&:id)
      assert_equal report, tasks(:groceries).reload.position
      assert_equal groceries, tasks(:report).reload.position
    end

    test "refuses to move a task after itself" do
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:report)) }
    end

    test "refuses a target owned by someone else or deleted" do
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:foreign)) }
      assert_raises(Move::Error) { Move.call(task: tasks(:report), after: tasks(:recent_trash)) }
      assert_equal 1, tasks(:report).reload.position
    end
  end
end
