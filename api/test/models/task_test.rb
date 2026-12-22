require "test_helper"

class TaskTest < ActiveSupport::TestCase
  test "requires a title of at most 200 characters" do
    assert_not Task.new(user: users(:one), title: " ").valid?
    assert_not Task.new(user: users(:one), title: "x" * 201).valid?
    assert Task.new(user: users(:one), title: "x" * 200).valid?
  end

  test "squishes whitespace in the title" do
    assert_equal "Plan the trip", Task.new(title: "  Plan   the\ntrip ").title
  end

  test "rejects an unknown priority instead of raising" do
    task = Task.new(user: users(:one), title: "x", priority: "urgent")

    assert_not task.valid?
    assert_includes task.errors[:priority], "is not included in the list"
  end

  test "new tasks go to the top of the manual order" do
    task = users(:one).tasks.create!(title: "Newest")

    assert_operator task.position, :<, users(:one).tasks.where.not(id: task.id).minimum(:position)
  end

  test "status is derived from completed_at" do
    assert tasks(:dentist).completed?
    assert_not tasks(:groceries).completed?
  end

  test "complete! is idempotent and keeps the first completion time" do
    task = tasks(:groceries).complete!
    first = task.completed_at

    travel 1.hour do
      assert_equal first, task.complete!.completed_at
    end
  end

  test "reopen! clears completion" do
    assert_nil tasks(:dentist).reopen!.completed_at
  end

  test "overdue means pending and past due" do
    assert tasks(:report).overdue?
    assert_not tasks(:groceries).overdue?
    tasks(:report).complete!
    assert_not tasks(:report).overdue?
  end

  test "discard! and undiscard! toggle soft deletion" do
    task = tasks(:groceries)

    assert task.discard!.discarded?
    assert_not_includes Task.kept, task
    assert_not task.undiscard!.discarded?
  end

  test "restore! brings a task back at the top, even after the list was reordered" do
    task = tasks(:report).discard!
    Tasks::Move.call(task: tasks(:dentist), after: nil)

    task.restore!

    assert_not task.discarded?
    assert_equal tasks(:report), users(:one).tasks.kept.ordered_by(:manual).first
  end

  test "stores a blank description as null" do
    assert_nil Task.new(description: "  ").description
  end

  test "with_status filters and rejects unknown values" do
    kept = users(:one).tasks.kept

    assert_equal [ tasks(:dentist) ], kept.with_status("completed").to_a
    assert_equal [ tasks(:groceries), tasks(:report) ].sort, kept.with_status("pending").to_a.sort
    assert_equal 3, kept.with_status("all").count
    assert_raises(ArgumentError) { kept.with_status("archived") }
  end

  test "search matches title or description, case-insensitively, treating % literally" do
    kept = users(:one).tasks.kept

    assert_equal [ tasks(:groceries) ], kept.search("COFFEE").to_a
    assert_equal [ tasks(:report) ], kept.search("quarterly").to_a
    assert_empty kept.search("100%").to_a
    assert_equal 3, kept.search("  ").count
  end

  test "orders by each sort mode, deterministically" do
    kept = users(:one).tasks.kept

    assert_equal %i[groceries report dentist].map { tasks(_1) }, kept.ordered_by("manual").to_a
    assert_equal %i[dentist report groceries].map { tasks(_1) }, kept.ordered_by("newest").to_a
    assert_equal %i[report groceries dentist].map { tasks(_1) }, kept.ordered_by("due_date").to_a, "undated tasks last"
    assert_equal %i[report groceries dentist].map { tasks(_1) }, kept.ordered_by("priority").to_a
  end
end
