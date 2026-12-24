# frozen_string_literal: true

module Mutations
  class CreateTask < TaskMutation
    argument :title, String, required: true
    argument :description, String, required: false
    argument :priority, Types::TaskPriorityEnum, required: false
    argument :due_on, GraphQL::Types::ISO8601Date, required: false

    # Per account, on top of the per-IP endpoint limit: one account (say,
    # the shared demo) can't fill the database.
    CREATES_PER_HOUR = 200

    def resolve(**attributes)
      throttle!("user:#{current_user.id}", limit: CREATES_PER_HOUR, period: 1.hour,
                message: "You've added a lot of tasks in the last hour. Try again later.")
      saved(current_user.tasks.new(attributes.slice(:title, :description, :priority, :due_on).compact), event: :created)
    end
  end
end
