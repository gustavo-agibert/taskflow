# frozen_string_literal: true

module Mutations
  class ReopenTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      published(:reopened, find_task!(id).reopen!)
    end
  end
end
