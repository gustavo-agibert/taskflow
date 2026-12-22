# frozen_string_literal: true

module Types
  class QueryType < Types::BaseObject
    field :ping, String, null: false, description: "Health check for the GraphQL endpoint."

    def ping
      "pong"
    end
  end
end
