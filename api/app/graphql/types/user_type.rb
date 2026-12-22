# frozen_string_literal: true

module Types
  class UserType < Types::BaseObject
    implements GraphQL::Types::Relay::Node
    global_id_field :id

    field :email_address, String, null: false
    field :sort_mode, Types::SortModeEnum, null: false
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false
  end
end
