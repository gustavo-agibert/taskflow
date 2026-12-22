# frozen_string_literal: true

module Mutations
  # Reorders a task in the manual sort: places it right after `afterId`,
  # or at the top when `afterId` is null.
  class MoveTask < TaskMutation
    argument :id, ID, required: true
    argument :after_id, ID, required: false

    def resolve(id:, after_id: nil)
      task = find_task!(id)
      after = find_task!(after_id) if after_id
      { task: Tasks::Move.call(task: task, after: after), errors: [] }
    rescue Tasks::Move::Error => e
      { task: nil, errors: [ { path: [ "afterId" ], message: e.message } ] }
    end
  end
end
