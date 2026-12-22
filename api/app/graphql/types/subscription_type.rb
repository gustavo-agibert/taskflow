# frozen_string_literal: true

module Types
  class SubscriptionType < Types::BaseObject
    field :task_events, subscription: Subscriptions::TaskEvents
  end
end
