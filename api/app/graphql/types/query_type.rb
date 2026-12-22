# frozen_string_literal: true

module Types
  class QueryType < Types::BaseObject
    # Relay object identification. Lookups are scoped to the current user in
    # TaskflowSchema.object_from_id, so a guessed ID never leaks another
    # user's data.
    include GraphQL::Types::Relay::HasNodeField

    MAX_NODES = 100

    field :ping, String, null: false, description: "Health check for the GraphQL endpoint."
    field :me, Types::UserType, null: true, description: "The signed-in user, or null when signed out."

    field :nodes, [ GraphQL::Types::Relay::Node, null: true ], null: false,
      description: "Fetches objects by ID, in order; null for IDs that are unknown or not yours." do
      argument :ids, [ ID ], required: true, validates: { length: { maximum: MAX_NODES } }
    end

    field :tasks, Types::TaskType.connection_type, null: false,
      description: "The signed-in user's tasks. Cursors are keyset-based, so they stay valid while the list changes." do
      argument :status, Types::TaskStatusEnum, required: false, default_value: "all"
      argument :search, String, required: false, description: "Matches title or description.",
        validates: { length: { maximum: Task::SEARCH_MAX_LENGTH } }
      argument :sort, Types::SortModeEnum, required: false,
        description: "Defaults to the user's saved sort mode."
    end

    field :task_counts, Types::TaskCountsType, null: false do
      argument :search, String, required: false, description: "Count only tasks matching this search.",
        validates: { length: { maximum: Task::SEARCH_MAX_LENGTH } }
    end

    def ping
      "pong"
    end

    def me
      context[:current_user]
    end

    # One query for all task IDs instead of one per ID.
    def nodes(ids:)
      user = context[:current_user] or return ids.map { nil }

      task_ids = ids.map { TaskflowSchema.decode_id(_1, "Task") }
      tasks = user.tasks.kept.where(id: task_ids.compact).index_by { _1.id.to_s }
      ids.zip(task_ids).map do |id, task_id|
        task_id ? tasks[task_id] : TaskflowSchema.object_from_id(id, context)
      end
    end

    def tasks(status:, search: nil, sort: nil)
      user = current_user!
      Tasks::Listing.new(relation: user.tasks.kept.with_status(status).search(search), sort_mode: sort || user.sort_mode)
    end

    # One grouped query instead of three COUNTs.
    def task_counts(search: nil)
      completed, pending = current_user!.tasks.kept.search(search)
        .pluck(Arel.sql("COUNT(*) FILTER (WHERE completed_at IS NOT NULL)"),
               Arel.sql("COUNT(*) FILTER (WHERE completed_at IS NULL)"))
        .first
      { total: completed + pending, pending: pending, completed: completed }
    end

    private

    def current_user!
      context[:current_user] or
        raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
    end
  end
end
