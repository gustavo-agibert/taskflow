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

    # Costs as much as fetching each ID on its own, so aliases can't multiply
    # a cheap-looking field into thousands of lookups.
    field :nodes, [ GraphQL::Types::Relay::Node, null: true ], null: false,
      complexity: ->(_ctx, args, child) { [ args[:ids].size, 1 ].max * child },
      description: "Fetches objects by ID, in order; null for IDs that are unknown or not yours." do
      argument :ids, [ ID ], required: true, validates: { length: { maximum: MAX_NODES } }
    end

    field :tasks, Types::TaskType.connection_type, null: false,
      description: "The signed-in user's tasks. Cursors are keyset-based, so they stay valid while the list changes." do
      argument :status_id, ID, required: false, description: "Only tasks in this status."
      argument :search, String, required: false, description: "Matches title or description.",
        validates: { length: { maximum: Task::SEARCH_MAX_LENGTH } }
      argument :sort, Types::SortModeEnum, required: false,
        description: "Defaults to the user's saved sort mode."
    end

    field :statuses, [ Types::StatusType ], null: false,
      description: "The signed-in user's statuses, in their order, with the transitions between them."

    field :status_counts, [ Types::StatusCountType ], null: false,
      description: "Tasks per status, one entry per status in the user's order (zeros included)." do
      argument :search, String, required: false, description: "Count only tasks matching this search.",
        validates: { length: { maximum: Task::SEARCH_MAX_LENGTH } }
    end

    def ping
      "pong"
    end

    def me
      context[:current_user]
    end

    # One query per type (tasks, statuses) instead of one per ID.
    def nodes(ids:)
      user = context[:current_user] or return ids.map { nil }

      task_ids = ids.map { TaskflowSchema.decode_id(_1, "Task") }
      status_ids = ids.map { TaskflowSchema.decode_id(_1, "Status") }
      tasks = user.tasks.kept.where(id: task_ids.compact).index_by { _1.id.to_s }
      statuses = status_ids.any? ? user.statuses.where(id: status_ids.compact).index_by { _1.id.to_s } : {}
      ids.each_with_index.map do |id, i|
        if task_ids[i] then tasks[task_ids[i]]
        elsif status_ids[i] then statuses[status_ids[i]]
        else TaskflowSchema.object_from_id(id, context) # a User: no query
        end
      end
    end

    def tasks(status_id: nil, search: nil, sort: nil)
      user = current_user!
      relation = user.tasks.kept.search(search)
      if status_id
        found = user.statuses.find_by(id: TaskflowSchema.decode_id(status_id, "Status"))
        relation = found ? relation.in_status(found) : relation.none # unknown or foreign: nothing
      end
      Tasks::Listing.new(relation: relation, sort_mode: sort || user.sort_mode)
    end

    def statuses = current_user!.statuses

    # One grouped query for every status.
    def status_counts(search: nil)
      user = current_user!
      counts = user.tasks.kept.search(search).group(:status_id).count
      user.statuses.map { |status| { status: status, count: counts.fetch(status.id, 0) } }
    end

    private

    def current_user!
      context[:current_user] or
        raise GraphQL::ExecutionError.new("You must be signed in", extensions: { code: "UNAUTHENTICATED" })
    end
  end
end
