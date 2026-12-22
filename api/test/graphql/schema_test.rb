require "test_helper"

# Fails when the GraphQL schema changes without re-dumping schema.graphql,
# which the React app's generated types are built from.
class SchemaTest < ActiveSupport::TestCase
  test "committed schema.graphql matches the code" do
    committed = Rails.root.join("schema.graphql").read
    current = TaskflowSchema.to_definition

    assert_equal committed, current, "Schema changed: run `bin/rails graphql:schema:dump`"
  end
end
