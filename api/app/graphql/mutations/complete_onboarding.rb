# frozen_string_literal: true

module Mutations
  # Records that the user has seen the welcome tour, so it doesn't open by
  # itself again. Idempotent: keeps the first time.
  class CompleteOnboarding < BaseMutation
    description "Marks the welcome tour as seen (no-op if it already was)."

    field :user, Types::UserType, null: true

    def resolve
      current_user.update!(onboarded_at: Time.current) unless current_user.onboarded_at
      { user: current_user, errors: [] }
    end
  end
end
