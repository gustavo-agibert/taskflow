# frozen_string_literal: true

module Types
  class TaskCountsType < Types::BaseObject
    description "Number of tasks per status, for the filter tabs."

    field :total, Int, null: false, description: "All tasks, pending and completed."
    field :pending, Int, null: false
    field :completed, Int, null: false
  end
end
