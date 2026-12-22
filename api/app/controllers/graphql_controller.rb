# frozen_string_literal: true

# Single entry point for every GraphQL operation.
class GraphqlController < ApplicationController
  # Broad abuse guard for the whole endpoint; tighter per-mutation limits
  # (e.g. sign-in) live in the mutations via RateLimiter.
  rate_limit to: 300, within: 1.minute, by: -> { request.remote_ip }, with: -> { render_rate_limited }

  before_action :require_json

  # Malformed requests get a GraphQL-shaped 400 instead of an HTML 500.
  rescue_from JSON::ParserError, ArgumentError do |error|
    render_error "Bad request: #{error.message}", status: :bad_request
  end

  def execute
    session_cookie = SessionCookie.new(cookies: cookies, request: request)
    @current_user = session_cookie.current_user
    Sentry.set_user(id: @current_user.id) if @current_user && Sentry.initialized?
    # context[:current_user] is the single source of truth for "who is
    # asking"; signIn/signOut update it for later fields in the same request.
    result = TaskflowSchema.execute(
      params[:query],
      variables: prepare_variables(params[:variables]),
      operation_name: params[:operationName],
      context: {
        current_user: @current_user,
        session_cookie: session_cookie,
        request: request,
        client_id: client_id
      }
    )
    render json: result
  end

  private

  # Per-tab id the web app sends so live events can name their origin.
  # Not trusted for anything else; malformed values are dropped.
  def client_id
    value = request.headers["X-Client-Id"].to_s
    value if value.match?(/\A[\w-]{1,64}\z/)
  end

  # Extra fields for the request's log line (see config/initializers/lograge.rb).
  def log_payload
    # Client-supplied, so capped: one request can't bloat every log line.
    { operation: params[:operationName].to_s.first(100).presence, user_id: @current_user&.id }.compact
  end

  # CSRF defense. The session cookie is SameSite=Lax, and on top of that we
  # only accept application/json: a cross-site <form> can't send that
  # content type, and a cross-origin fetch with it triggers a CORS
  # preflight, which this API never approves. Apollo Server uses the same
  # strategy; it needs no token plumbing in the client.
  def require_json
    return if request.media_type == "application/json"

    render_error "Requests must be sent as application/json", status: :unsupported_media_type
  end

  # Variables arrive as a hash, or as a JSON-encoded string from some clients.
  def prepare_variables(variables)
    case variables
    when String then variables.present? ? JSON.parse(variables) : {}
    when ActionController::Parameters then variables.to_unsafe_hash # validated by the schema
    when nil then {}
    else raise ArgumentError, "Unexpected variables: #{variables.inspect}"
    end
  end

  def render_rate_limited
    render_error "Too many requests, slow down", status: :too_many_requests, code: "RATE_LIMITED"
  end

  def render_error(message, status:, code: nil)
    error = { message: message }
    error[:extensions] = { code: code } if code
    render json: { errors: [ error ] }, status: status
  end
end
