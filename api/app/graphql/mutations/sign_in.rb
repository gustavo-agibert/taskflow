# frozen_string_literal: true

module Mutations
  class SignIn < BaseMutation
    self.authenticated = false

    INVALID = "Invalid email address or password"
    # Its password is published in the README: guessing it is pointless, and
    # a per-account limit would only let anyone lock reviewers out.
    PUBLIC_DEMO = "demo@example.com"

    argument :email_address, String, required: true
    argument :password, String, required: true

    field :user, Types::UserType, null: true

    def resolve(email_address:, password:)
      email = User.normalize_value_for(:email_address, email_address)
      buckets = failure_buckets(email)
      rate_limited! if buckets.any? { |key, limit, _| RateLimiter.over?(key, limit: limit) }

      # authenticate_by takes the same time whether or not the email exists,
      # so response timing doesn't reveal which accounts are registered.
      user = User.authenticate_by(email_address: email_address, password: password)
      unless user
        buckets.each { |key, _, period| RateLimiter.record(key, period: period) }
        return { user: nil, errors: [ { path: nil, message: INVALID } ] }
      end

      context[:session_cookie].start_for(user)
      context[:session_cookie].remember_account(email)
      context[:current_user] = user # visible to later fields of this request
      { user: user, errors: [] }
    end

    private

    # Only failed attempts count, so signing in normally never locks anyone
    # out. Three buckets, each closing a different hole:
    # - IP + email: one client guessing one account
    # - IP:         one client trying a password across many accounts (spraying)
    # - email:      one account attacked from rotating IPs (credential stuffing).
    #   Skipped on a browser that has signed in to this account before (and for
    #   the public demo), so failures from elsewhere can't lock the owner out.
    def failure_buckets(email)
      buckets = [
        [ key("ip-email:#{remote_ip}:#{email}"), 10, 3.minutes ],
        [ key("ip:#{remote_ip}"), 50, 15.minutes ]
      ]
      unless email == PUBLIC_DEMO || context[:session_cookie].known_account?(email)
        buckets << [ key("email:#{email}"), 20, 15.minutes ]
      end
      buckets
    end

    def key(name) = "#{self.class.graphql_name}:#{name}"
  end
end
