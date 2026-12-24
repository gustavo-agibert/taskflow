# frozen_string_literal: true

module Mutations
  # Every mutation:
  # - requires a signed-in user unless it opts out with `self.authenticated = false`
  # - returns `errors: [UserError!]!` for expected failures (errors as data)
  #
  # Plain GraphQL::Schema::Mutation (not RelayClassicMutation): clients pass
  # arguments directly, e.g. `signIn(emailAddress: ..., password: ...)`.
  class BaseMutation < GraphQL::Schema::Mutation
    argument_class Types::BaseArgument
    field_class Types::BaseField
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

    # ActiveModel errors -> [{ path: ["emailAddress"], message: "Email address is invalid" }].
    # Errors on :base are about the whole input, so they get no path.
    def errors_from(record)
      record.errors.map do |error|
        path = error.attribute == :base ? nil : [ error.attribute.to_s.camelize(:lower) ]
        { path: path, message: error.full_message }
      end
    end

    def throttle!(key, limit:, period:, message: "Too many attempts, try again later")
      RateLimiter.hit!("#{self.class.graphql_name}:#{key}", limit: limit, period: period)
    rescue RateLimiter::Exceeded
      rate_limited!(message)
    end

    def rate_limited!(message = "Too many attempts, try again later")
      raise GraphQL::ExecutionError.new(message, extensions: { code: "RATE_LIMITED" })
    end

    def remote_ip = context[:request].remote_ip
  end
end
