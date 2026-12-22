# frozen_string_literal: true

module Types
  class SortModeEnum < Types::BaseEnum
    graphql_name "SortMode"
    description "How tasks are ordered."

    value "MANUAL", value: "manual", description: "The user's own drag-and-drop order."
    value "NEWEST", value: "newest", description: "Most recently created first."
    value "DUE_DATE", value: "due_date", description: "Soonest due first; undated last."
    value "PRIORITY", value: "priority", description: "Highest priority first, then soonest due."
  end
end
