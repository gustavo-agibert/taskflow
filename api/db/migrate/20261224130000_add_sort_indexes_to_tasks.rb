# One index per sort order, matching Task::SORT_KEYS column for column, so a
# page (first or keyset) reads only its rows instead of sorting every task
# the user has. Partial on kept tasks, like the manual-order index.
class AddSortIndexesToTasks < ActiveRecord::Migration[8.1]
  DUE = "COALESCE(due_on, DATE '9999-12-31')"

  def change
    add_index :tasks, "user_id, created_at DESC, id DESC",
              where: "discarded_at IS NULL", name: "index_tasks_on_user_newest_kept"
    add_index :tasks, "user_id, (#{DUE}), priority DESC, id",
              where: "discarded_at IS NULL", name: "index_tasks_on_user_due_kept"
    add_index :tasks, "user_id, priority DESC, (#{DUE}), id",
              where: "discarded_at IS NULL", name: "index_tasks_on_user_priority_kept"
  end
end
