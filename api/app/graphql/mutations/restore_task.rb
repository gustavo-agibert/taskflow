# frozen_string_literal: true

module Mutations
  class RestoreTask < TaskMutation
    argument :id, ID, required: true

    def resolve(id:)
      { task: find_task!(id, scope: :discarded).undiscard!, errors: [] }
    end
  end
end
