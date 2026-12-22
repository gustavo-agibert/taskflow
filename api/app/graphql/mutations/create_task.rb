# frozen_string_literal: true

module Mutations
  class CreateTask < TaskMutation
    argument :title, String, required: true
    argument :description, String, required: false
    argument :priority, Types::TaskPriorityEnum, required: false
    argument :due_on, GraphQL::Types::ISO8601Date, required: false

    def resolve(**attributes)
      saved(current_user.tasks.new(attributes.slice(:title, :description, :priority, :due_on).compact), event: :created)
    end
  end
end
