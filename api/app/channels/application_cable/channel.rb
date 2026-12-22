module ApplicationCable
  class Channel < ActionCable::Channel::Base
    # The session is checked when the socket connects, and again every
    # minute: a socket must not outlive its session (expiry, or a sign-out
    # this browser never saw). Closing it makes the client end its session.
    periodically :verify_session!, every: 1.minute

    private

    def verify_session!
      return if Session.active.exists?(id: connection.current_session.id)

      connection.close(reason: ActionCable::INTERNAL[:disconnect_reasons][:unauthorized], reconnect: false)
    end
  end
end
