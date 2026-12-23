# frozen_string_literal: true

module Types
  class TaskType < Types::BaseObject
    implements GraphQL::Types::Relay::Node
    global_id_field :id

    field :title, String, null: false
    field :description, String, null: true
    field :priority, Types::TaskPriorityEnum, null: false
    field :due_on, GraphQL::Types::ISO8601Date, null: true
    field :status, Types::StatusType, null: false
    field :completed, Boolean, null: false, method: :completed?,
      description: "In a status of kind DONE."
    field :completed_at, GraphQL::Types::ISO8601DateTime, null: true
    field :overdue, Boolean, null: false, method: :overdue?,
      description: "In an open status and past its due date."
    field :position, Int, null: false, description: "Place in the manual order (ascending)."
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false
    field :updated_at, GraphQL::Types::ISO8601DateTime, null: false

    # Batched: a page of tasks loads its statuses in one query.
    def status = dataload_record(Status, object.status_id)
  end
end
