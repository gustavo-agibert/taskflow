module ApplicationCable
  # Authenticates WebSocket connections with the same session cookie (and
  # the same expiry rules) as HTTP requests.
  class Connection < ActionCable::Connection::Base
    # The session too, so signing out can close exactly this browser's
    # sockets (see SignOut) and leave the user's other devices connected.
    identified_by :current_user, :current_session

    def connect
      self.current_session = SessionCookie.new(cookies: cookies, request: request).current_session
      reject_unauthorized_connection unless current_session
      self.current_user = current_session.user
    end
  end
end
