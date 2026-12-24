# Serves the React app's index.html for page routes (/tasks, /sign-in, ...)
# so client-side routing works on reload and deep links. Only in the Docker
# image, which puts the built page at spa/index.html; in development Vite
# serves the page instead, and this answers 404.
class SpaController < ActionController::API
  class_attribute :index, default: Rails.root.join("spa/index.html")

  def show
    return head :not_found unless index.exist?

    # Always revalidated: a deploy must reach open tabs on their next load.
    # The hashed assets it points at are the ones cached for a year.
    response.headers["Cache-Control"] = "no-cache"
    response.headers["Content-Security-Policy"] = content_security_policy
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    send_file index, type: "text/html", disposition: "inline"
  end

  private

  # Defence in depth should an XSS ever land: scripts only from this origin
  # (the built page has no inline scripts; theme-init.js is a file for this
  # reason), no plugins, no framing, no form posts elsewhere. Styles allow
  # inline because the toast library injects a <style> element at runtime.
  # connect-src names the WebSocket origin too (older browsers don't count
  # ws/wss as 'self') and Sentry's ingest hosts, used only when configured.
  def content_security_policy
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self' #{request.ssl? ? "wss" : "ws"}://#{request.host_with_port} #{sentry_hosts.join(" ")}",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join("; ")
  end

  SENTRY_INGEST = %w[https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io].freeze

  # sentry.io's regional ingest hosts, plus the host of a configured DSN
  # (self-hosted Sentry, say), so the page can report to it.
  def sentry_hosts
    dsn = ENV["SENTRY_DSN"].presence && URI.parse(ENV["SENTRY_DSN"])
    dsn&.host ? SENTRY_INGEST | [ "#{dsn.scheme}://#{dsn.host}#{":#{dsn.port}" unless dsn.port == dsn.default_port}" ] : SENTRY_INGEST
  rescue URI::InvalidURIError
    SENTRY_INGEST
  end
end
