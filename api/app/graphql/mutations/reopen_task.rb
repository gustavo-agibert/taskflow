# frozen_string_literal: true

module Mutations
  # Unticking the checkbox: back to the user's default open status.
  class ReopenTask < TaskMutation
    description "Moves a done task back to the user's default open status (no-op if it is open)."
    argument :id, ID, required: true

    def resolve(id:)
      task = find_task!(id)
      task.reopen ? published(:reopened, task) : { task: nil, errors: errors_from(task) }
    end
  end
end
