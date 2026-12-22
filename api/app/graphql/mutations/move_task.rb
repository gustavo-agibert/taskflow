# frozen_string_literal: true

module Mutations
  # Reorders a task in the manual sort: places it right after `afterId`, or
  # at the top when `afterId` is null. Only allowed while the user's sort
  # mode is MANUAL, since other orders would hide the result.
  class MoveTask < TaskMutation
    description "Move a task in the manual order. Returns every task whose position changed."

    argument :id, ID, required: true
    argument :after_id, ID, required: false, description: "The task to place it after; null for the top."

    field :moved_tasks, [ Types::TaskType ], null: false,
      description: "All tasks whose position changed (including the moved one), in manual order."

    def resolve(id:, after_id: nil)
      task = find_task!(id)
      return failure("Switch to manual sorting to reorder tasks") unless current_user.sorted_by_manual?

      after = find_task!(after_id) if after_id
      moved = Tasks::Move.call(task: task, after: after)
      TaskEvents.publish(:moved, task, after: after, origin: context[:client_id])
      { task: moved.find { _1.id == task.id } || task, moved_tasks: moved, errors: [] }
    rescue Tasks::Move::Error => e
      failure(e.message)
    end

    private

    def failure(message)
      { task: nil, moved_tasks: [], errors: [ { path: [ "afterId" ], message: message } ] }
    end
  end
end
