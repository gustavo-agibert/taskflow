# frozen_string_literal: true

module Types
  class TaskPriorityEnum < Types::BaseEnum
    graphql_name "TaskPriority"
    value "LOW", value: "low"
    value "MEDIUM", value: "medium"
    value "HIGH", value: "high"
  end
end
