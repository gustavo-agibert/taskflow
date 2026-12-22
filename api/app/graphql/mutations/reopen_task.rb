# frozen_string_literal: true

module Mutations
  class ReopenTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      { task: find_task!(id).reopen!, errors: [] }
    end
  end
end
