# frozen_string_literal: true

module Mutations
  # Shared lookup for mutations that act on one task. Every lookup goes
  # through current_user.tasks, so another user's task is "not found".
  #
  # Payload convention: `task` is null only when `errors` is not empty.
  class TaskMutation < BaseMutation
    field :task, Types::TaskType, null: true

    private

    def find_task!(id, scope: :kept)
      raw_id = TaskflowSchema.decode_id(id, "Task")
      task = current_user.tasks.public_send(scope).find_by(id: raw_id) if raw_id
      task or raise GraphQL::ExecutionError.new("Task not found", extensions: { code: "NOT_FOUND" })
    end

    def saved(task, event:)
      return { task: nil, errors: errors_from(task) } unless task.save

      published(event, task)
    end

    # Success payload, after telling the user's other tabs and devices.
    def published(event, task, after: nil)
      TaskEvents.publish(event, task, after: after, origin: context[:client_id])
      { task: task, errors: [] }
    end
  end
end
