# frozen_string_literal: true

module Mutations
  class SignIn < BaseMutation
    self.authenticated = false

    INVALID = "Invalid email address or password"

    argument :email_address, String, required: true
    argument :password, String, required: true

    field :user, Types::UserType, null: true

    def resolve(email_address:, password:)
      # Per IP *and* email: slows down guessing one account without letting a
      # single noisy client lock everyone out.
      throttle!("#{context[:request].remote_ip}:#{email_address.strip.downcase}", limit: 10, period: 3.minutes)

      # authenticate_by takes the same time whether or not the email exists,
      # so response timing doesn't reveal which accounts are registered.
      user = User.authenticate_by(email_address: email_address, password: password)
      return { user: nil, errors: [ { path: nil, message: INVALID } ] } unless user

      context[:session_cookie].start_for(user)
      context[:current_user] = user
      { user: user, errors: [] }
    end
  end
end
