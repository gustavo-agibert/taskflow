# frozen_string_literal: true

module Types
  class TaskCountsType < Types::BaseObject
    description "Number of tasks open and completed. Deprecated: use statusCounts."

    field :total, Int, null: false, description: "All tasks, pending and completed."
    field :pending, Int, null: false
    field :completed, Int, null: false
  end
end
