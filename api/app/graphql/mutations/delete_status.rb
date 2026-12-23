# frozen_string_literal: true

module Mutations
  # Deletes a status. Its tasks (deleted ones too, which Undo could bring
  # back) move to moveTasksTo, whatever the transitions say: the user chose
  # where they go. A default status can't be deleted, so each kind always
  # keeps one.
  class DeleteStatus < StatusMutation
    argument :id, ID, required: true
    argument :move_tasks_to, ID, required: false, description: "Required when the status has tasks."

    field :deleted_status_id, ID, null: true
    field :moved_task_count, Int, null: true

    def resolve(id:, move_tasks_to: nil)
      locked do
        status = find_status!(id)
        throw :failed, failure("id", "Make another #{status.kind} status the default first") if status.default?

        count = status.tasks.count
        moved = count.positive? ? move_tasks(status, move_tasks_to, count) : 0
        status.destroy!
        success(deleted_status_id: id, moved_task_count: moved)
      end
    end

    private

    def move_tasks(status, target_id, count)
      unless target_id
        throw :failed, failure("moveTasksTo", "Choose where to move its #{count} #{'task'.pluralize(count)}")
      end
      target = find_status!(target_id, path: "moveTasksTo")
      throw :failed, failure("moveTasksTo", "Choose another status") if target == status

      completed_at = target.kind_done? ? Arel.sql("COALESCE(completed_at, NOW())") : nil
      status.tasks.update_all(status_id: target.id, completed_at: completed_at, updated_at: Time.current)
    end
  end
end
