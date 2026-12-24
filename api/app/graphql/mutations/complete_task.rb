# frozen_string_literal: true

module Mutations
  # The checkbox: moves the task to the user's default done status. A
  # dedicated mutation instead of changeTaskStatus, so it is idempotent
  # (completing twice keeps the first completion time) and the client needs
  # no status id. Fails, as data, when that transition is not allowed.
  class CompleteTask < TaskMutation
    description "Moves the task to the user's default done status (no-op if it is already done)."
    argument :id, ID, required: true

    def resolve(id:)
      task = find_task!(id)
      task.complete ? published(:completed, task) : { task: nil, errors: errors_from(task) }
    end
  end
end
