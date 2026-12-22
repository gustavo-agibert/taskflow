require "test_helper"

# What lograge adds to each request's log line (config/initializers/lograge.rb).
class RequestLoggingTest < ActionDispatch::IntegrationTest
  def log_fields = Rails.application.config.lograge.custom_payload_method.call(controller)

  test "names the GraphQL operation and the user, never the variables" do
    sign_in_as users(:one)
    post "/graphql", params: { query: "query Me { me { id } }", operationName: "Me", variables: { secret: "pw" } }, as: :json

    assert_equal({ operation: "Me", user_id: users(:one).id }, log_fields)
  end

  test "leaves out what isn't known" do
    post "/graphql", params: { query: "{ me { id } }" }, as: :json

    assert_equal({}, log_fields)
  end
end
