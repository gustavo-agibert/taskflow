# frozen_string_literal: true

module Mutations
  # Adds a status at the end of the user's order, with no transitions yet.
  class CreateStatus < StatusMutation
    argument :name, String, required: true
    argument :kind, Types::StatusKindEnum, required: false, default_value: "open"
    argument :color, Types::StatusColorEnum, required: false

    field :status, Types::StatusType, null: true

    def resolve(name:, kind:, color: nil)
      locked do
        status = current_user.statuses.new(name: name, kind: kind, color: color || "slate",
                                           position: (current_user.statuses.maximum(:position) || -1) + 1)
        status.save or invalid(status)
        success(status: status)
      end
    end
  end
end
