# frozen_string_literal: true

module Mutations
  # Sets the order of the statuses (filter tabs and board columns).
  class ReorderStatuses < StatusMutation
    argument :ids, [ ID ], required: true, description: "Every one of the user's statuses, in the new order.",
                           validates: { length: { maximum: Status::MAX_PER_USER } }

    def resolve(ids:)
      locked do
        raw = ids.map { TaskflowSchema.decode_id(_1, "Status") }
        current = current_user.statuses.pluck(:id).map(&:to_s)
        unless raw.none?(&:nil?) && raw.sort == current.sort
          throw :failed, failure("ids", "List every status exactly once")
        end

        # One UPDATE, built with Arel so no SQL string is assembled:
        #   UPDATE statuses SET position = CASE statuses.id WHEN 7 THEN 0 WHEN 3 THEN 1 … END
        #   WHERE statuses.user_id = …
        order = raw.each_with_index.reduce(Arel::Nodes::Case.new(Status.arel_table[:id])) do |node, (id, position)|
          node.when(Integer(id)).then(position)
        end
        current_user.statuses.unscope(:order).update_all(position: order)
        success
      end
    end
  end
end
