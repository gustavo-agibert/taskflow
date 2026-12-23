# frozen_string_literal: true

module Types
  class StatusType < Types::BaseObject
    implements GraphQL::Types::Relay::Node
    global_id_field :id
    description "One of the signed-in user's statuses (ADR 0008)."

    field :name, String, null: false
    field :kind, Types::StatusKindEnum, null: false
    field :color, String, null: false, description: "One of #{Status::COLORS.join(', ')}."
    field :position, Int, null: false, description: "Place in the user's order (ascending)."
    field :is_default, Boolean, null: false, method: :default?,
      description: "New tasks start in the default open status; the checkbox moves a task to the default done one."
    field :next_statuses, [ Types::StatusType ], null: false,
      description: "Where a task in this status may move to, in the user's order."

    # Callers preload outgoing_transitions: :to_status (see StatusesQuery).
    def next_statuses
      object.outgoing_transitions.map(&:to_status).sort_by { [ _1.position, _1.id ] }
    end
  end
end
