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
  end
end

# Helpers for exercising the GraphQL schema directly (fast, no HTTP).
module GraphqlTestHelper
  def execute_graphql(query, variables: {}, context: {})
    result = TaskflowSchema.execute(query, variables: variables, context: context)
    result.to_h.deep_symbolize_keys
  end
end
