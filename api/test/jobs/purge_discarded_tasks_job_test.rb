require "test_helper"

class PurgeDiscardedTasksJobTest < ActiveJob::TestCase
  test "hard-deletes tasks discarded longer ago than the retention window" do
    old, recent, live = tasks(:old_trash, :recent_trash, :groceries)

    PurgeDiscardedTasksJob.perform_now

    assert_not Task.exists?(old.id)
    assert Task.exists?(recent.id), "recently deleted tasks must stay restorable"
    assert Task.exists?(live.id)
  end
end
