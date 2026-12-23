# frozen_string_literal: true

class TaskflowSchema < GraphQL::Schema
  query(Types::QueryType)
  mutation(Types::MutationType)
  subscription(Types::SubscriptionType)

  # Subscriptions are delivered through Action Cable (Redis pub/sub), see
  # GraphqlChannel.
  use GraphQL::Subscriptions::ActionCableSubscriptions

  # Batch-loads records to avoid N+1 queries (fiber-based).
  use GraphQL::Dataloader

  # Guard against abusive queries.
  connections.add(Tasks::Listing, Connections::KeysetConnection)

  # Connections: page through tasks in chunks; nobody can ask for 10k rows.
  default_page_size 25
  default_max_page_size 100

  max_depth 10
  # Connection cost scales with `first`, so one full page (100 tasks x ~10
  # fields) fits, while first: 1000 or several aliased full pages do not.
  max_complexity 1000
  max_query_string_tokens 5000
  validate_max_errors 100

  # Introspection stays on outside production so codegen and dev tools work.
  disable_introspection_entry_points if Rails.env.production?

  # Relay-style global IDs: opaque base64 of "TypeName:id", which lets Apollo
  # normalize its cache by id.
  def self.id_from_object(object, type_definition, _ctx)
    GraphQL::Schema::UniqueWithinType.encode(type_definition.graphql_name, object.id)
  end

  # The reverse lookup is always scoped to the signed-in user: an unknown,
  # foreign or malformed ID simply resolves to null (no existence leak).
  def self.object_from_id(global_id, ctx)
    user = ctx[:current_user] or return nil

    if (id = decode_id(global_id, "Task"))
      user.tasks.kept.find_by(id: id)
    elsif (id = decode_id(global_id, "Status"))
      user.statuses.find_by(id: id)
    elsif (id = decode_id(global_id, "User"))
      user if user.id.to_s == id
    end
  end

  # The database id inside a global ID, or nil when the ID is malformed or
  # belongs to a different type.
  def self.decode_id(global_id, expected_type)
    type_name, id = GraphQL::Schema::UniqueWithinType.decode(global_id.to_s)
    id if type_name == expected_type
  rescue GraphQL::ExecutionError, ArgumentError
    nil
  end

  def self.resolve_type(_abstract_type, object, _ctx)
    case object
    when Task then Types::TaskType
    when User then Types::UserType
    when Status then Types::StatusType
    else raise GraphQL::RequiredImplementationMissingError, "No GraphQL type for #{object.class}"
    end
  end
end
