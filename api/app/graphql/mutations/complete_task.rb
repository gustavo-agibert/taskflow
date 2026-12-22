# frozen_string_literal: true

module Mutations
  # A dedicated mutation instead of `updateTask(completed: true)`: it is
  # idempotent (completing twice keeps the first completion time) and gives
  # completion its own place for future rules or events.
  class CompleteTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      published(:completed, find_task!(id).complete!)
    end
  end
end
