# frozen_string_literal: true

module Types
  class UserType < Types::BaseObject
    implements GraphQL::Types::Relay::Node
    global_id_field :id

    field :email_address, String, null: false
    field :sort_mode, Types::SortModeEnum, null: false
    field :onboarded, Boolean, null: false,
          description: "Whether the user has seen the welcome tour (see completeOnboarding)."
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false

    def onboarded = object.onboarded_at.present?
  end
end
