require "test_helper"

# What lograge adds to each request's log line (config/initializers/lograge.rb).
class RequestLoggingTest < ActionDispatch::IntegrationTest
  def log_fields = Rails.application.config.lograge.custom_payload_method.call(controller)

  test "names the GraphQL operation and the user, never the variables" do
    sign_in_as users(:one)
    post "/graphql", params: { query: "query Me { me { id } }", operationName: "Me", variables: { secret: "pw" } }, as: :json

    assert_equal({ operation: "Me", user_id: users(:one).id }, log_fields)
  end

  test "caps the client-supplied operation name" do
    post "/graphql", params: { query: "{ me { id } }", operationName: "x" * 500 }, as: :json

    assert_equal 100, log_fields[:operation].length
  end

  # Lograge only runs where enabled (production, LOGRAGE=1), so this builds
  # the line the way it does: its own field extraction and JSON formatter,
  # fed a real request's event.
  test "the JSON line has no params or variables" do
    events = []
    ActiveSupport::Notifications.subscribed(->(event) { events << event }, "process_action.action_controller", monotonic: false) do
      post "/graphql", params: { query: "query Me { me { id } }", operationName: "Me", variables: { title: "secret plans" } }, as: :json
    end
    event = events.sole
    assert_match "secret plans", event.payload[:params].to_s, "the raw event does carry them"

    config = Rails.application.config.lograge
    fields = Lograge::LogSubscribers::ActionController.new.send(:extract_request, event, event.payload)
    line = config.formatter.call(fields.merge(log_fields, config.custom_options.call(event)))

    assert_equal "Me", JSON.parse(line)["operation"]
    assert_no_match(/secret plans|variables|params/, line)
  end

  test "hooks the API controller base, or the fields above never reach the line" do
    assert_operator GraphqlController, :<, Rails.application.config.lograge.base_controller_class.constantize
  end

  test "leaves out what isn't known" do
    post "/graphql", params: { query: "{ me { id } }" }, as: :json

    assert_equal({}, log_fields)
  end
end
