# frozen_string_literal: true

module Types
  class StatusCountType < Types::BaseObject
    description "How many of the user's tasks are in one status, for the filter tabs and board columns."

    field :status_id, ID, null: false
    field :count, Int, null: false

    def status_id = TaskflowSchema.id_from_object(object[:status], Types::StatusType, context)
    def count = object[:count]
  end
end
