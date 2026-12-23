# frozen_string_literal: true

module Mutations
  # Replaces where a task in one status may move to.
  class SetStatusTransitions < StatusMutation
    argument :id, ID, required: true, description: "The status the transitions start from."
    argument :to_status_ids, [ ID ], required: true

    field :status, Types::StatusType, null: true

    def resolve(id:, to_status_ids:)
      locked do
        status = find_status!(id)
        targets = to_status_ids.uniq.map { find_status!(_1, path: "toStatusIds") }
        throw :failed, failure("toStatusIds", "A status can't move to itself") if targets.include?(status)

        status.outgoing_transitions.delete_all
        targets.each { |target| status.outgoing_transitions.create!(to_status: target) }
        success(status: status)
      end
    end
  end
end
