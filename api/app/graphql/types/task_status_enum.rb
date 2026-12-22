# frozen_string_literal: true

module Types
  class TaskStatusEnum < Types::BaseEnum
    graphql_name "TaskStatus"
    description "Which tasks to list."

    value "ALL", value: "all"
    value "PENDING", value: "pending", description: "Not completed yet."
    value "COMPLETED", value: "completed"
  end
end
