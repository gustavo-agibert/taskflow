# frozen_string_literal: true

module Mutations
  class SignOut < BaseMutation
    field :success, Boolean, null: false

    def resolve
      if (session = context[:session_cookie].current_session)
        # Live updates stop with the session: close this browser's sockets.
        ActionCable.server.remote_connections.where(current_user: session.user, current_session: session).disconnect
      end
      context[:session_cookie].terminate
      context[:current_user] = nil
      { success: true, errors: [] }
    end
  end
end
