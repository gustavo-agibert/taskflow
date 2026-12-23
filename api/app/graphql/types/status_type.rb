# frozen_string_literal: true

module Types
  class StatusType < Types::BaseObject
    implements GraphQL::Types::Relay::Node
    global_id_field :id
    description "One of the signed-in user's statuses (ADR 0008)."

    field :name, String, null: false
    field :kind, Types::StatusKindEnum, null: false
    field :color, Types::StatusColorEnum, null: false
    field :position, Int, null: false, description: "Place in the user's order (ascending)."
    field :is_default, Boolean, null: false, method: :default?,
      description: "New tasks start in the default open status; the checkbox moves a task to the default done one."
    field :next_statuses, [ Types::StatusType ], null: false,
      description: "Where a task in this status may move to, in the user's order."

    # Batched across statuses (Sources::NextStatuses), however they were reached.
    def next_statuses = dataloader.with(Sources::NextStatuses).load(object.id)
  end
end
