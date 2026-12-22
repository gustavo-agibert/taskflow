# frozen_string_literal: true

module Types
  class QueryType < Types::BaseObject
    # Relay object identification. Lookups are scoped to the current user in
    # TaskflowSchema.object_from_id, so a guessed ID never leaks another
    # user's data.
    include GraphQL::Types::Relay::HasNodeField
    include GraphQL::Types::Relay::HasNodesField

    field :ping, String, null: false, description: "Health check for the GraphQL endpoint."
    field :me, Types::UserType, null: true, description: "The signed-in user, or null when signed out."

    field :tasks, Types::TaskType.connection_type, null: false, description: "The signed-in user's tasks." do
      argument :status, Types::TaskStatusEnum, required: false, default_value: "all"
      argument :search, String, required: false, description: "Matches title or description."
      argument :sort, Types::SortModeEnum, required: false,
        description: "Defaults to the user's saved sort mode."
    end

    field :task_counts, Types::TaskCountsType, null: false do
      argument :search, String, required: false, description: "Count only tasks matching this search."
    end

    def ping
      "pong"
    end

    def me
      context[:current_user]
    end

    def tasks(status:, search: nil, sort: nil)
      user = current_user!
      user.tasks.kept.with_status(status).search(search).ordered_by(sort || user.sort_mode)
    end

    # One grouped query instead of three COUNTs.
    def task_counts(search: nil)
      completed, pending = current_user!.tasks.kept.search(search)
        .pluck(Arel.sql("COUNT(*) FILTER (WHERE completed_at IS NOT NULL)"),
               Arel.sql("COUNT(*) FILTER (WHERE completed_at IS NULL)"))
        .first
      { all: completed + pending, pending: pending, completed: completed }
    end

    private

    def current_user!
      context[:current_user] or
        raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
    end
  end
end
