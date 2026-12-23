# frozen_string_literal: true

module Mutations
  # Sets the order of the statuses (filter tabs and board columns).
  class ReorderStatuses < StatusMutation
    argument :ids, [ ID ], required: true, description: "Every one of the user's statuses, in the new order."

    def resolve(ids:)
      locked do
        raw = ids.map { TaskflowSchema.decode_id(_1, "Status") }
        current = current_user.statuses.pluck(:id).map(&:to_s)
        throw :failed, failure("ids", "List every status exactly once") unless raw.sort == current.sort

        raw.each_with_index { |id, position| current_user.statuses.where(id: id).update_all(position: position) }
        success
      end
    end
  end
end
