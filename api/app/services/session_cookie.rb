# Reads and writes the session cookie for one request (HTTP or Action Cable).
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

    id = @cookies.signed[COOKIE]
    @current_session = (Session.active.find_by(id: id) if id)
  end

  def current_user = current_session&.user

  # Ends any session this browser already had, so re-signing in (or switching
  # accounts) never leaves an orphaned, still-valid Session row behind.
  def start_for(user)
    terminate
    @current_session = user.sessions.create!(user_agent: @request.user_agent, ip_address: @request.remote_ip)
    @cookies.signed[COOKIE] = {
      value: @current_session.id,
      expires: Session::TTL.from_now,
      httponly: true,
      same_site: :lax,
      # e2e runs over plain http, so only production insists on https.
      secure: Rails.env.production?
    }
    @current_session
  end

  def terminate
    current_session&.destroy
    @current_session = nil
    @cookies.delete(COOKIE)
  end
end
