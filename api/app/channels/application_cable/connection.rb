module ApplicationCable
  # Authenticates WebSocket connections with the same session cookie (and
  # the same expiry rules) as HTTP requests.
  class Connection < ActionCable::Connection::Base
    identified_by :current_user

    def connect
      self.current_user = SessionCookie.new(cookies: cookies, request: request).current_user
      reject_unauthorized_connection unless current_user
    end
  end
end
