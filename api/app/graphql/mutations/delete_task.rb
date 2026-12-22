# frozen_string_literal: true

module Mutations
  # Soft delete: the task can be brought back with restoreTask ("Undo").
  class DeleteTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      published(:deleted, find_task!(id).discard!)
    end
  end
end
