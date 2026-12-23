# frozen_string_literal: true

module Types
  class SubscriptionType < Types::BaseObject
    field :task_events, subscription: Subscriptions::TaskEvents
    field :status_events, subscription: Subscriptions::StatusEvents
  end
end
