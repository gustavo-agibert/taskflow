# frozen_string_literal: true

module Mutations
  # Brings back a soft-deleted task, at the top of the manual order.
  class RestoreTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      published(:restored, find_task!(id, scope: :discarded).restore!)
    end
  end
end
