# frozen_string_literal: true

module Mutations
  # Creates an account. It deliberately does not sign the user in: the
  # requested flow is sign up first, then sign in.
  #
  # Trade-off: "has already been taken" reveals that an email is registered.
  # Accepted for a clearer sign-up UX; the per-IP limit makes harvesting slow.
  class SignUp < BaseMutation
    self.authenticated = false

    argument :email_address, String, required: true
    argument :password, String, required: true
    argument :password_confirmation, String, required: true

    field :user, Types::UserType, null: true

    def resolve(email_address:, password:, password_confirmation:)
      throttle!(remote_ip, limit: 10, period: 1.hour)

      user = User.new(email_address: email_address, password: password, password_confirmation: password_confirmation)
      if user.save
        { user: user, errors: [] }
      else
        { user: nil, errors: errors_from(user) }
      end
    end
  end
end
