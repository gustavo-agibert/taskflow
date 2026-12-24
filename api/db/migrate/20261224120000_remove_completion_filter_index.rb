# The pending/completed filter is gone (lists filter by status_id, which
# has its own index), so the index that served it goes too.
class RemoveCompletionFilterIndex < ActiveRecord::Migration[8.1]
  def change
    remove_index :tasks, [ :user_id, :completed_at ], where: "discarded_at IS NULL",
                                                      name: "index_tasks_on_user_and_status_kept"
  end
end
