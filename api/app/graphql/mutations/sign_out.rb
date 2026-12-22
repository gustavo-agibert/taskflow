# frozen_string_literal: true

module Mutations
  class SignOut < BaseMutation
    field :success, Boolean, null: false

    def resolve
      context[:session_cookie].terminate
      context[:current_user] = nil
      { success: true, errors: [] }
    end
  end
end
