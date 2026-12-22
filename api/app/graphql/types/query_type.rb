# frozen_string_literal: true

module Types
  class QueryType < Types::BaseObject
    field :ping, String, null: false, description: "Health check for the GraphQL endpoint."
    field :me, Types::UserType, null: true, description: "The signed-in user, or null when signed out."

    def ping
      "pong"
    end

    def me
      context[:current_user]
    end
  end
end
