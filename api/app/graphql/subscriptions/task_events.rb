# frozen_string_literal: true

module Subscriptions
  # Live updates for the signed-in user's tasks. Scoped per user: an event
  # is only ever delivered to sockets of the user who owns the task.
  class TaskEvents < GraphQL::Schema::Subscription
    description "Changes to your tasks made anywhere: other tabs, other devices."
    subscription_scope :current_user
    type Types::TaskEventType, null: false

    def authorized?(**)
      return true if context[:current_user]

      raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
    end

    # (The default `subscribe` sends nothing back; events arrive as they happen.)
    def update = object
  end
end
