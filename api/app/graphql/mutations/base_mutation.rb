# frozen_string_literal: true

module Mutations
  # Every mutation:
  # - requires a signed-in user unless it opts out with `self.authenticated = false`
  # - returns `errors: [UserError!]!` for expected failures (errors as data)
  class BaseMutation < GraphQL::Schema::RelayClassicMutation
    argument_class Types::BaseArgument
    field_class Types::BaseField
    input_object_class Types::BaseInputObject
    object_class Types::BaseObject

    class_attribute :authenticated, default: true

    field :errors, [ Types::UserErrorType ], null: false, description: "Expected failures, e.g. validation errors."

    def ready?(**)
      if authenticated && current_user.nil?
        raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
      end

      true
    end

    private

    def current_user = context[:current_user]

    # ActiveModel errors -> [{ path: ["emailAddress"], message: "Email address is invalid" }]
    def errors_from(record)
      record.errors.map do |error|
        { path: [ error.attribute.to_s.camelize(:lower) ], message: error.full_message }
      end
    end

    def throttle!(key, limit:, period:)
      RateLimiter.hit!("#{self.class.graphql_name}:#{key}", limit: limit, period: period)
    rescue RateLimiter::Exceeded
      raise GraphQL::ExecutionError.new("Too many attempts, try again later", extensions: { code: "RATE_LIMITED" })
    end
  end
end
