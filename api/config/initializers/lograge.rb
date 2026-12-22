# One JSON line per request instead of Rails' multi-line logs: easy to ship
# to any log service and to query.
#
# Every GraphQL call hits the same action, so the line carries what makes it
# useful: the operation name and who ran it. Never variables (they hold
# passwords and task contents).
Rails.application.configure do
  config.lograge.enabled = Rails.env.production? || ENV["LOGRAGE"].present?
  config.lograge.formatter = Lograge::Formatters::Json.new
  # API-only app: lograge hooks ActionController::Base by default, which
  # would silently drop custom_payload below.
  config.lograge.base_controller_class = "ActionController::API"
  config.lograge.custom_payload do |controller|
    controller.respond_to?(:log_payload, true) ? controller.send(:log_payload) : {}
  end
  config.lograge.custom_options = lambda do |event|
    # Written as the request ends (event.time is a monotonic Float in Rails 8).
    { time: Time.now.utc.iso8601(3), request_id: event.payload[:request]&.request_id }.compact
  end
end
