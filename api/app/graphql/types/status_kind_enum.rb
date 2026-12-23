# frozen_string_literal: true

module Types
  class StatusKindEnum < Types::BaseEnum
    graphql_name "StatusKind"
    description "Whether a task in the status counts as completed."

    value "OPEN", value: "open", description: "Still to do: can be overdue."
    value "DONE", value: "done", description: "Completed: never overdue; collapsed on the board."
  end
end
