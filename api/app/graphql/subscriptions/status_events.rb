# frozen_string_literal: true

module Subscriptions
  # Live updates for the signed-in user's statuses, scoped per user like
  # TaskEvents.
  class StatusEvents < GraphQL::Schema::Subscription
    description "Changes to your statuses made anywhere: other tabs, other devices."
    subscription_scope :current_user
    type Types::StatusEventType, null: false

    def authorized?(**)
      return true if context[:current_user]

      raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
    end

    def update = object
  end
end
