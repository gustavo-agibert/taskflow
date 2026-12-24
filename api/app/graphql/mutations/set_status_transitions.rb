# frozen_string_literal: true

module Mutations
  # Replaces where a task in one status may move to.
  class SetStatusTransitions < StatusMutation
    argument :id, ID, required: true, description: "The status the transitions start from."
    argument :to_status_ids, [ ID ], required: true,
                                     description: "At most #{Status::MAX_PER_USER} (the most statuses a user can have)."

    field :status, Types::StatusType, null: true

    def resolve(id:, to_status_ids:)
      locked do
        too_many!("toStatusIds") if to_status_ids.size > Status::MAX_PER_USER
        status = find_status!(id)
        # One query for all targets, one insert for all transitions.
        ids = to_status_ids.uniq.map { TaskflowSchema.decode_id(_1, "Status") }
        targets = current_user.statuses.where(id: ids.compact).to_a
        throw :failed, failure("toStatusIds", "Status not found") if ids.include?(nil) || targets.size != ids.size
        throw :failed, failure("toStatusIds", "A status can't move to itself") if targets.include?(status)

        status.outgoing_transitions.delete_all
        # insert_all skips StatusTransition's validations: each holds by
        # construction here (targets are the user's, not the status itself,
        # and unique after uniq + delete_all; the DB backs the last two).
        StatusTransition.insert_all(targets.map { { from_status_id: status.id, to_status_id: _1.id } }) if targets.any?
        success(status: status)
      end
    end
  end
end
