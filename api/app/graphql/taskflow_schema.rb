# frozen_string_literal: true

class TaskflowSchema < GraphQL::Schema
  query(Types::QueryType)
  mutation(Types::MutationType)

  # Batch-loads records to avoid N+1 queries (fiber-based).
  use GraphQL::Dataloader

  # Guard against abusive queries.
  max_depth 10
  max_complexity 200
  max_query_string_tokens 5000
  validate_max_errors 100

  # Introspection stays on outside production so codegen and dev tools work.
  disable_introspection_entry_points if Rails.env.production?

  # Relay-style global IDs: opaque base64 of "TypeName:id", which lets Apollo
  # normalize its cache by id. Resolving an ID back to a record
  # (object_from_id / the node field) is added together with per-user
  # scoping, so one user can never load another user's records by ID.
  def self.id_from_object(object, type_definition, _ctx)
    GraphQL::Schema::UniqueWithinType.encode(type_definition.graphql_name, object.id)
  end
end
