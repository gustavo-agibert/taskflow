ENV["RAILS_ENV"] ||= "test"

if ENV.fetch("COVERAGE", "true") == "true"
  require "simplecov"
  SimpleCov.start "rails" do
    enable_coverage :branch
    group "GraphQL", "app/graphql"
    # Raised as the codebase grows; CI fails below this line.
    minimum_coverage line: 90
  end
end

require_relative "../config/environment"
require "rails/test_help"

module ActiveSupport
  class TestCase
    parallelize(workers: :number_of_processors)

    # Each parallel worker writes its own coverage result; SimpleCov merges them.
    if defined?(SimpleCov)
      parallelize_setup { |worker| SimpleCov.command_name "#{SimpleCov.command_name}-#{worker}" }
      parallelize_teardown { |_worker| SimpleCov.result }
    end

    fixtures :all

    # Rate-limit counters live in the cache; start every test from zero.
    setup { Rails.cache.clear }

    # Every SQL statement the block runs, writes included (Prosopite only
    # watches SELECTs). Schema lookups and transaction bookkeeping aren't
    # counted. `matching` narrows it to statements about some tables.
    def count_queries(matching: nil, &block)
      queries = 0
      counter = lambda do |*, payload|
        sql = payload[:sql]
        next if payload[:name] == "SCHEMA" || sql.start_with?("SAVEPOINT", "RELEASE", "BEGIN", "COMMIT")
        queries += 1 if matching.nil? || sql.match?(matching)
      end
      ActiveSupport::Notifications.subscribed(counter, "sql.active_record", &block)
      queries
    end
  end
end

# Runs operations through the real HTTP endpoint, so cookies, the JSON-only
# CSRF guard and the controller context are all exercised.
module GraphqlRequestHelper
  def graphql(query, variables: {})
    post "/graphql", params: { query: query, variables: variables }, as: :json
    response.parsed_body
  end

  def gid(record)
    TaskflowSchema.id_from_object(record, "Types::#{record.class.name}Type".constantize, {})
  end

  def sign_in_as(user, password: "password")
    body = graphql(<<~GQL, variables: { email: user.email_address, password: password })
      mutation($email: String!, $password: String!) {
        signIn(emailAddress: $email, password: $password) { user { id } errors { message } }
      }
    GQL
    assert_empty body.dig("data", "signIn", "errors"), "sign in failed"
  end
end

ActiveSupport.on_load(:action_dispatch_integration_test) { include GraphqlRequestHelper }

# Fail any request in an integration test that triggers an N+1 query.
# Scoped per request: separate requests in one test are not an N+1.
require "prosopite"
Prosopite.raise = true
module DetectNPlusOne
  def process(...)
    Prosopite.scan { super }
  end
end
ActiveSupport.on_load(:action_dispatch_integration_test) { prepend DetectNPlusOne }
