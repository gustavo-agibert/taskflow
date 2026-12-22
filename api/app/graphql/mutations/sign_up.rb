# frozen_string_literal: true

module Mutations
  # Creates an account. It deliberately does not sign the user in: the
  # requested flow is sign up first, then sign in.
  class SignUp < BaseMutation
    self.authenticated = false

    argument :email_address, String, required: true
    argument :password, String, required: true
    argument :password_confirmation, String, required: true

    field :user, Types::UserType, null: true

    def resolve(**attributes)
      throttle!(context[:request].remote_ip, limit: 10, period: 1.hour)

      user = User.new(attributes)
      if user.save
        { user: user, errors: [] }
      else
        { user: nil, errors: errors_from(user) }
      end
    end
  end
end
