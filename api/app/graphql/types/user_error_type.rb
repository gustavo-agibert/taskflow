# frozen_string_literal: true

module Types
  # Expected, user-fixable failures (validation, bad credentials) are returned
  # as data on mutation payloads, so the UI can show them next to the right
  # field. Unexpected failures stay top-level GraphQL errors.
  class UserErrorType < Types::BaseObject
    description "A user-facing error, e.g. a failed validation."

    field :message, String, null: false, description: "Human-readable message."
    field :path, [ String ], null: true,
      description: "Path to the input field that caused the error, e.g. [\"emailAddress\"]. Null for errors about the whole input."
  end
end
