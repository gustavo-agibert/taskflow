# frozen_string_literal: true

module Mutations
  class UpdatePreferences < BaseMutation
    argument :sort_mode, Types::SortModeEnum, required: true

    field :user, Types::UserType, null: true

    # The enum argument already guarantees a valid sort mode, so a failure
    # here would be a bug, not user input: let it raise.
    def resolve(sort_mode:)
      current_user.update!(sort_mode: sort_mode)
      { user: current_user, errors: [] }
    end
  end
end
