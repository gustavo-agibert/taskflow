# frozen_string_literal: true

module Mutations
  class SignIn < BaseMutation
    self.authenticated = false

    INVALID = "Invalid email address or password"

    argument :email_address, String, required: true
    argument :password, String, required: true

    field :user, Types::UserType, null: true

    def resolve(email_address:, password:)
      throttle_attempts(User.normalize_value_for(:email_address, email_address))

      # authenticate_by takes the same time whether or not the email exists,
      # so response timing doesn't reveal which accounts are registered.
      user = User.authenticate_by(email_address: email_address, password: password)
      return { user: nil, errors: [ { path: nil, message: INVALID } ] } unless user

      context[:session_cookie].start_for(user)
      context[:current_user] = user # visible to later fields of this request
      { user: user, errors: [] }
    end

    private

    # Three buckets, each closing a different hole:
    # - IP + email: one client guessing one account
    # - email:      one account attacked from rotating IPs (credential stuffing)
    # - IP:         one client trying a password across many accounts (spraying)
    def throttle_attempts(email)
      throttle!("ip-email:#{remote_ip}:#{email}", limit: 10, period: 3.minutes)
      throttle!("email:#{email}", limit: 20, period: 15.minutes)
      throttle!("ip:#{remote_ip}", limit: 50, period: 15.minutes)
    end
  end
end
