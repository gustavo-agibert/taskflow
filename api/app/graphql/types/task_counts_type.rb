# frozen_string_literal: true

module Types
  class TaskCountsType < Types::BaseObject
    description "Number of tasks per status, for the filter tabs."

    field :all, Int, null: false
    field :pending, Int, null: false
    field :completed, Int, null: false
  end
end
