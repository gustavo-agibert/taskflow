# Reads and writes the session cookie for one request.
#
# Cookie-based sessions instead of a JWT in localStorage: the cookie is
# httpOnly (unreadable by injected scripts), SameSite=Lax, and backed by a
# Session row, so signing out really ends the session.
class SessionCookie
  COOKIE = :session_id

  def initialize(cookies:, request:)
    @cookies = cookies
    @request = request
  end

  def current_session
    return @current_session if defined?(@current_session)

    @current_session = (Session.find_by(id: @cookies.signed[COOKIE]) if @cookies.signed[COOKIE])
  end

  def start_for(user)
    @current_session = user.sessions.create!(user_agent: @request.user_agent, ip_address: @request.remote_ip)
    @cookies.signed.permanent[COOKIE] = {
      value: @current_session.id, httponly: true, same_site: :lax, secure: Rails.env.production?
    }
    @current_session
  end

  def terminate
    current_session&.destroy
    @current_session = nil
    @cookies.delete(COOKIE)
  end
end
