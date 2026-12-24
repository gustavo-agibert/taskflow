# frozen_string_literal: true

module Mutations
  # Brings back a soft-deleted task, at the top of the manual order.
  class RestoreTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      task = find_task!(id, scope: :discarded)
      return { task: nil, errors: errors_from(task) } unless task.restore!

      published(:restored, task)
    end
  end
end
