# frozen_string_literal: true

module Mutations
  # Unticking the checkbox: back to the user's default open status.
  class ReopenTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      task = find_task!(id)
      task.reopen ? published(:reopened, task) : { task: nil, errors: errors_from(task) }
    end
  end
end
