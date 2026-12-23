# frozen_string_literal: true

module Mutations
  # Moves a task to another status, along an allowed transition (ADR 0008).
  class ChangeTaskStatus < TaskMutation
    argument :id, ID, required: true
    argument :status_id, ID, required: true

    def resolve(id:, status_id:)
      task = find_task!(id)
      status = current_user.statuses.find_by(id: TaskflowSchema.decode_id(status_id, "Status"))
      return { task: nil, errors: [ { path: [ "statusId" ], message: "Status not found" } ] } unless status

      was_completed = nil
      moved = task.move_to(status) { was_completed = task.completed? }
      return { task: nil, errors: errors_from(task).map { _1.merge(path: [ "statusId" ]) } } unless moved

      # Clients keep one cache rule per kind; crossing open/done is what
      # moves a task between their lists.
      kind = if was_completed == task.completed? then :updated
      elsif task.completed? then :completed
      else :reopened
      end
      published(kind, task)
    end
  end
end
