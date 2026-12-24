# frozen_string_literal: true

module Mutations
  # Adds a status at the end of the user's order. It starts connected both
  # ways to every open status, so tasks can reach it (and leave it) right
  # away; the transitions can be narrowed in the dialog.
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
        connect_to_open_statuses(status)
        success(status: status)
      end
    end

    private

    # One insert for both directions.
    def connect_to_open_statuses(status)
      others = current_user.statuses.kind_open.where.not(id: status.id).pluck(:id)
      rows = others.flat_map do |id|
        [ { from_status_id: id, to_status_id: status.id }, { from_status_id: status.id, to_status_id: id } ]
      end
      StatusTransition.insert_all(rows) if rows.any?
    end
  end
end
