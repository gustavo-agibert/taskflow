require "test_helper"

class GraphqlEndpointTest < ActionDispatch::IntegrationTest
  test "answers a ping over HTTP" do
    post "/graphql", params: { query: "{ ping }" }, as: :json

    assert_response :success
    assert_equal "pong", response.parsed_body.dig("data", "ping")
  end

  test "accepts variables sent as a JSON string" do
    post "/graphql", params: { query: "{ ping }", variables: "{}" }, as: :json

    assert_response :success
    assert_equal "pong", response.parsed_body.dig("data", "ping")
  end

  test "accepts variables sent as a JSON object" do
    post "/graphql", params: { query: "{ ping }", variables: {} }, as: :json

    assert_equal "pong", response.parsed_body.dig("data", "ping")
  end

  test "treats a blank variables string as no variables" do
    post "/graphql", params: { query: "{ ping }", variables: "" }, as: :json

    assert_equal "pong", response.parsed_body.dig("data", "ping")
  end

  test "rejects variables of an unexpected shape" do
    post "/graphql", params: { query: "{ ping }", variables: %w[a b] }, as: :json

    assert_response :bad_request
    assert_match(/Unexpected variables/, response.parsed_body.dig("errors", 0, "message"))
  end

  test "answers malformed variables JSON with a GraphQL error" do
    post "/graphql", params: { query: "{ ping }", variables: "{not json" }, as: :json

    assert_response :bad_request
    assert_match(/Bad request/, response.parsed_body.dig("errors", 0, "message"))
  end

  test "rejects queries that are too deep" do
    deep = "{ " + ("__schema { types { fields { type { ofType { ofType { ofType { ofType { ofType { ofType { name } } } } } } } } } }") + " }"
    post "/graphql", params: { query: deep }, as: :json

    assert_match(/exceeds max depth/, response.parsed_body.dig("errors", 0, "message"))
  end

  test "nodes costs per ID, so aliases can't multiply it past the limit" do
    sign_in_as users(:one)
    ids = Array.new(100) { gid(statuses(:one_todo)) }
    aliases = 11.times.map { |i| "a#{i}: nodes(ids: $ids) { id }" }.join(" ")

    body = graphql("query($ids: [ID!]!) { #{aliases} }", variables: { ids: ids })
    assert_match(/complexity/i, body.dig("errors", 0, "message").to_s)
  end

  test "nodes looks up tasks and statuses with one query each" do
    sign_in_as users(:one)
    ids = [ gid(tasks(:report)), gid(statuses(:one_todo)), gid(statuses(:one_done)), gid(users(:one)) ]

    tables = []
    count = ->(*, payload) { tables << payload[:sql][/FROM "(tasks|statuses)"/, 1] }
    body = ActiveSupport::Notifications.subscribed(count, "sql.active_record") do
      graphql("query($ids: [ID!]!) { nodes(ids: $ids) { id } }", variables: { ids: ids })
    end
    assert_equal ids, body.dig("data", "nodes").map { _1["id"] }
    assert_equal({ "tasks" => 1, "statuses" => 1 }, tables.compact.tally)
  end
end
