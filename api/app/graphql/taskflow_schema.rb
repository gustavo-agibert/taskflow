# frozen_string_literal: true

class TaskflowSchema < GraphQL::Schema
  query(Types::QueryType)

  # Batch-loads records to avoid N+1 queries (fiber-based).
  use GraphQL::Dataloader

  # Guard against abusive queries.
  max_depth 10
  max_complexity 200
  max_query_string_tokens 5000
  validate_max_errors 100

  # Introspection stays on outside production so codegen and dev tools work.
  disable_introspection_entry_points if Rails.env.production?
end
