# frozen_string_literal: true

module Mutations
  # Deletes a status. Its tasks (deleted ones too, which Undo could bring
  # back) move to moveTasksTo, whatever the transitions say: the user chose
  # where they go. The default (where new tasks start) and the last done
  # status can't be deleted.
  class DeleteStatus < StatusMutation
    argument :id, ID, required: true
    argument :move_tasks_to, ID, required: false, description: "Required when the status has tasks."

    field :deleted_status_id, ID, null: true
    field :moved_task_count, Int, null: true

    def resolve(id:, move_tasks_to: nil)
      locked do
        status = find_status!(id)
        throw :failed, failure("id", "New tasks start here: choose another starting status first") if status.default?
        throw :failed, failure("id", Status::LAST_DONE) if status.last_done?

        # Trashed tasks move too (Undo may bring them back), but the user is
        # told about the ones they can see, as the filter tabs count them.
        visible = status.tasks.kept.count
        moved = move_tasks(status, move_tasks_to, visible) if status.tasks.exists?
        status.destroy!
        success(deleted_status_id: id, moved_task_count: moved ? visible : 0)
      end
    end

    private

    def move_tasks(status, target_id, count)
      unless target_id
        message = count.positive? ? "Choose where to move its #{count} #{'task'.pluralize(count)}" : "Choose where to move its deleted tasks"
        throw :failed, failure("moveTasksTo", message)
      end
      target = find_status!(target_id, path: "moveTasksTo")
      throw :failed, failure("moveTasksTo", "Choose another status") if target == status

      completed_at = target.kind_done? ? Arel.sql("COALESCE(completed_at, NOW())") : nil
      status.tasks.update_all(status_id: target.id, completed_at: completed_at, updated_at: Time.current)
    end
  end
end
