# The privacy policy for error reports, enforced in code instead of relying
# on the SDK's defaults: a report may say *which* user (by ID) hit *which*
# operation, never what they typed. GraphQL variables carry passwords and
# task contents, and parameter filtering only knows field names like
# "password", not "title" or "description".
module SentryPrivacy
  # Fields of the request kept in a report; the body, cookies and query
  # string are dropped, and headers keep only harmless ones.
  SAFE_HEADERS = %w[User-Agent Content-Type X-Request-Id].freeze

  def self.scrub_event(event, _hint = nil)
    if (request = event.request)
      request.data = nil
      request.cookies = nil
      request.query_string = nil
      request.headers = request.headers.to_h.slice(*SAFE_HEADERS) if request.headers
    end
    event.extra&.except!(:variables, "variables", :params, "params")
    event
  end

  def self.scrub_breadcrumb(breadcrumb, _hint = nil)
    breadcrumb.data = breadcrumb.data.except(:params, "params", :variables, "variables") if breadcrumb.data.is_a?(Hash)
    breadcrumb
  end
end
