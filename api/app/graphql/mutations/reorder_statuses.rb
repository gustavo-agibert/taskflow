# frozen_string_literal: true

module Mutations
  # Sets the order of the statuses (filter tabs and board columns).
  class ReorderStatuses < StatusMutation
    argument :ids, [ ID ], required: true, description: "Every one of the user's statuses, in the new order."

    def resolve(ids:)
      locked do
        raw = ids.map { TaskflowSchema.decode_id(_1, "Status") }
        current = current_user.statuses.pluck(:id).map(&:to_s)
        unless raw.none?(&:nil?) && raw.sort == current.sort
          throw :failed, failure("ids", "List every status exactly once")
        end

        # One UPDATE; ids are known integers by now.
        cases = raw.each_with_index.map { |id, position| "WHEN #{Integer(id)} THEN #{position}" }.join(" ")
        current_user.statuses.unscope(:order).update_all(Arel.sql("position = CASE id #{cases} END"))
        success
      end
    end
  end
end
