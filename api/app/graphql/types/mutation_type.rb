# frozen_string_literal: true

module Types
  # Mounted on the schema once the first mutation (signUp) exists:
  # GraphQL does not allow an empty Mutation type.
  class MutationType < Types::BaseObject
  end
end
