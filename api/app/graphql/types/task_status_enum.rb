# frozen_string_literal: true

module Types
  class TaskStatusEnum < Types::BaseEnum
    graphql_name "TaskStatus"
    description "Which tasks to list, by kind of status. Deprecated: filter by statusId instead."

    value "ALL", value: "all"
    value "PENDING", value: "pending", description: "In an open status."
    value "COMPLETED", value: "completed", description: "In a done status."
  end
end
