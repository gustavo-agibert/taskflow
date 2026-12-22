# frozen_string_literal: true

module Mutations
  # Partial update: omitted arguments are left alone, explicit nulls clear
  # optional fields (e.g. `dueOn: null` removes the due date).
  class UpdateTask < TaskMutation
    argument :id, ID, required: true
    argument :title, String, required: false
    argument :description, String, required: false
    argument :priority, Types::TaskPriorityEnum, required: false
    argument :due_on, GraphQL::Types::ISO8601Date, required: false

    def resolve(id:, **attributes)
      task = find_task!(id)
      task.assign_attributes(attributes.slice(:title, :description, :priority, :due_on))
      saved(task, event: :updated)
    end
  end
end
