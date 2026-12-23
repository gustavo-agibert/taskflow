# frozen_string_literal: true

module Types
  class StatusEventType < Types::BaseObject
    graphql_name "StatusEvent"
    description "The signed-in user's statuses changed, in any tab or device. Tasks may have moved or " \
                "changed completion with them: refetch tasks and counts."

    field :statuses, [ Types::StatusType ], null: false, description: "All the user's statuses, as they are now."
    field :origin, String, null: true,
      description: "The browser tab that made the change (its X-Client-Id), so that tab can skip its own echo."

    def statuses = object[:user].statuses
    def origin = object[:origin]
  end
end
