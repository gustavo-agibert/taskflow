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

  # Accounts that have signed in on this browser before (encrypted, so the
  # list can't be read or edited). Lets a sign-in skip the per-account
  # limit, so attackers failing from elsewhere can't lock the owner out.
  KNOWN = :known_accounts
  KNOWN_MAX = 5

  def known_account?(email) = known_accounts.include?(account_digest(email))

  def remember_account(email)
    known = ([ account_digest(email) ] + known_accounts).uniq.first(KNOWN_MAX)
    @cookies.encrypted[KNOWN] = {
      value: known, expires: 1.year.from_now, httponly: true, same_site: :lax, secure: Rails.env.production?
    }
  end

  def terminate
    current_session&.destroy
    @current_session = nil
    @cookies.delete(COOKIE)
  end

  private

  def known_accounts = Array(@cookies.encrypted[KNOWN])

  def account_digest(email) = OpenSSL::Digest::SHA256.hexdigest(email)[0, 16]
end
