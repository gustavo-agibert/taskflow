# frozen_string_literal: true

module Mutations
  # Shared by the mutations that change the user's statuses. Each runs under
  # a lock on the user row, so two tabs can't break the invariants together
  # (one default per kind, unique positions). Every payload carries the full,
  # updated list, so the client replaces it rather than patching it.
  class StatusMutation < BaseMutation
    field :statuses, [ Types::StatusType ], null: true, description: "All the user's statuses, after the change."

    private

    # A list longer than any user's statuses: refused as data, like every
    # other failure here, before any per-id work.
    def too_many!(path)
      throw :failed, failure(path, "At most #{Status::MAX_PER_USER} statuses")
    end

    def find_status!(id, path: "id")
      found = current_user.statuses.find_by(id: TaskflowSchema.decode_id(id, "Status"))
      found or throw(:failed, failure(path, "Status not found"))
    end

    # Runs the block in a transaction with the user row locked (the same lock
    # task moves take, see Task#move_to), and tells the user's other tabs. A
    # `throw :failed, payload` inside it rolls back and returns the payload.
    # requires_new, so the rollback also works inside an outer transaction.
    def locked
      result = nil
      ActiveRecord::Base.transaction(requires_new: true) do
        current_user.lock!
        result = catch(:failed) { yield }
        raise ActiveRecord::Rollback if result[:errors].present?
      end
      StatusEvents.publish(current_user, origin: context[:client_id]) if result[:errors].empty?
      result
    end

    def failure(path, message) = { errors: [ { path: path && [ path ], message: message } ] }

    def invalid(record) = throw(:failed, { errors: errors_from(record) })

    def success(**extra)
      { statuses: current_user.statuses.reload.to_a, errors: [] }.merge(extra)
    end
  end
end
