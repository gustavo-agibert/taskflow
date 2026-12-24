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
      count_attempt!(buckets)

      # authenticate_by takes the same time whether or not the email exists,
      # so response timing doesn't reveal which accounts are registered.
      user = User.authenticate_by(email_address: email_address, password: password)
      return { user: nil, errors: [ { path: nil, message: INVALID } ] } unless user

      # A success gives its attempt back: only failures add up.
      buckets.each { |key, _, _| RateLimiter.refund(key) }
      context[:session_cookie].start_for(user)
      # The demo is exempt anyway: don't spend one of the browser's slots on it.
      context[:session_cookie].remember_account(email) unless email == PUBLIC_DEMO
      context[:current_user] = user # visible to later fields of this request
      { user: user, errors: [] }
    end

    private

    # Only failed attempts count (successes are refunded), so signing in
    # normally never locks anyone out. Three buckets, each closing a different hole:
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

    # Counted up front (atomic increments), so parallel guesses can't all
    # pass a check before any of them is recorded.
    def count_attempt!(buckets)
      buckets.each { |key, limit, period| RateLimiter.hit!(key, limit: limit, period: period) }
    rescue RateLimiter::Exceeded
      rate_limited!
    end

    def key(name) = "#{self.class.graphql_name}:#{name}"
  end
end
