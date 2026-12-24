require "test_helper"

class StatusMutationsTest < ActionDispatch::IntegrationTest
  STATUS = "id name kind color position isDefault nextStatuses { name }"

  setup { sign_in_as users(:one) }

  def mutate(name, args, variables, extra: "")
    signature = args.map { |arg, type| "$#{arg}: #{type}" }.join(", ")
    call = args.keys.map { |arg| "#{arg}: $#{arg}" }.join(", ")
    body = graphql("mutation(#{signature}) { #{name}(#{call}) { statuses { #{STATUS} } errors { path message } #{extra} } }",
                   variables: variables)
    assert_nil body["errors"], body["errors"].inspect
    body.dig("data", name)
  end

  # Swaps one method of one object for the block's duration.
  def with_replaced(object, name, replacement)
    original = object.method(name)
    object.define_singleton_method(name, &replacement)
    yield
  ensure
    object.singleton_class.send(:remove_method, name)
    object.define_singleton_method(name, original) unless object.respond_to?(name)
  end

  def names(result) = result["statuses"].map { _1["name"] }

  test "statuses lists the user's own, in order, with their transitions" do
    body = graphql("{ statuses { #{STATUS} } }")
    statuses = body.dig("data", "statuses")

    assert_equal [ "To do", "In progress", "Done" ], statuses.map { _1["name"] }
    assert_equal [ "In progress", "Done" ], statuses.first["nextStatuses"].map { _1["name"] }
    assert_equal [ "OPEN", "OPEN", "DONE" ], statuses.map { _1["kind"] }
  end

  test "statusCounts counts kept tasks per status, zeros included, and follows the search" do
    query = "query($search: String) { statusCounts(search: $search) { statusId count } }"
    counts = graphql(query).dig("data", "statusCounts").map { _1["count"] }
    assert_equal [ 2, 0, 1 ], counts
    assert_equal [ 1, 0, 0 ], graphql(query, variables: { search: "groceries" }).dig("data", "statusCounts").map { _1["count"] }
  end

  test "tasks filters by statusId, and a foreign status lists nothing" do
    query = "query($statusId: ID) { tasks(statusId: $statusId) { nodes { title status { name } } } }"
    nodes = graphql(query, variables: { statusId: gid(statuses(:one_done)) }).dig("data", "tasks", "nodes")
    assert_equal [ { "title" => "Book dentist appointment", "status" => { "name" => "Done" } } ], nodes

    assert_empty graphql(query, variables: { statusId: gid(statuses(:two_todo)) }).dig("data", "tasks", "nodes")
    # An unknown or malformed id lists nothing too, rather than every task.
    [ gid(tasks(:groceries)), "garbage" ].each do |id|
      assert_empty graphql(query, variables: { statusId: id }).dig("data", "tasks", "nodes"), id
    end
  end

  test "a page of tasks loads the next statuses of all its statuses in one query" do
    users(:one).tasks.create!(title: "Another")
    tasks(:groceries).move_to(statuses(:one_doing)) # tasks in all three statuses
    queries = []
    counter = ->(*, payload) { queries << payload[:sql] if payload[:sql].include?("status_transitions") }
    body = ActiveSupport::Notifications.subscribed(counter, "sql.active_record") do
      graphql("{ tasks { nodes { status { name nextStatuses { name } } } } }")
    end

    assert_nil body["errors"]
    assert_equal 4, body.dig("data", "tasks", "nodes").size
    assert_equal 1, queries.size, queries.join("\n")
  end

  test "createStatus adds one at the end" do
    result = mutate("createStatus", { name: "String!", kind: "StatusKind", color: "StatusColor" },
                    { name: "Review", kind: "OPEN", color: "VIOLET" })

    assert_empty result["errors"]
    assert_equal [ "To do", "In progress", "Done", "Review" ], names(result)
    assert_equal({ "color" => "VIOLET", "position" => 3 }, result["statuses"].last.slice("color", "position"))
  end

  def moves(result) = result["statuses"].to_h { [ _1["name"], _1["nextStatuses"].map { |s| s["name"] } ] }

  test "a new open status connects both ways to the open ones, and on to every done one" do
    by_name = moves(mutate("createStatus", { name: "String!" }, { name: "Review" }))

    assert_equal [ "To do", "In progress", "Done" ], by_name["Review"]
    assert_includes by_name["To do"], "Review"
    assert_includes by_name["In progress"], "Review"
    assert_not_includes by_name["Done"], "Review"
    assert tasks(:groceries).move_to(users(:one).statuses.find_by!(name: "Review"))
  end

  test "with two done statuses, a new open one can reach both" do
    mutate("createStatus", { name: "String!", kind: "StatusKind" }, { name: "Archived", kind: "DONE" })
    by_name = moves(mutate("createStatus", { name: "String!" }, { name: "Review" }))

    assert_equal [ "To do", "In progress", "Done", "Archived" ], by_name["Review"]
  end

  test "a new done status is reached from the open ones and leads back to the default" do
    by_name = moves(mutate("createStatus", { name: "String!", kind: "StatusKind" }, { name: "Archived", kind: "DONE" }))

    assert_equal [ "To do" ], by_name["Archived"]
    assert_includes by_name["To do"], "Archived"
    assert_includes by_name["In progress"], "Archived"
    assert_not_includes by_name["Done"], "Archived"
  end

  test "createStatus returns validation errors as data" do
    result = mutate("createStatus", { name: "String!" }, { name: "done" })

    assert_nil result["statuses"]
    assert_equal [ { "path" => [ "name" ], "message" => "Name has already been taken" } ], result["errors"]
  end

  test "updateStatus renames, and making one the default takes it from the other" do
    result = mutate("updateStatus", { id: "ID!", name: "String", isDefault: "Boolean" },
                    { id: gid(statuses(:one_doing)), name: "Doing", isDefault: true })

    assert_empty result["errors"]
    assert_equal [ [ "To do", false ], [ "Doing", true ], [ "Done", false ] ], result["statuses"].map { [ _1["name"], _1["isDefault"] ] }
  end

  test "the default status can't lose its default or change kind" do
    id = gid(statuses(:one_todo))
    assert_equal "New tasks start here: choose another starting status first",
                 mutate("updateStatus", { id: "ID!", isDefault: "Boolean" }, { id: id, isDefault: false })["errors"].first["message"]
    assert_equal [ "kind" ], mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: id, kind: "DONE" })["errors"].first["path"]
    assert statuses(:one_todo).reload.kind_open?
  end

  test "a done status can't be where new tasks start" do
    result = mutate("updateStatus", { id: "ID!", isDefault: "Boolean" }, { id: gid(statuses(:one_done)), isDefault: true })
    assert_equal [ "isDefault" ], result["errors"].first["path"]
    assert_equal "New tasks can only start in an open status", result["errors"].first["message"]
    assert statuses(:one_todo).reload.default?
  end

  test "changing a status's kind completes or reopens its tasks" do
    tasks(:groceries).move_to(statuses(:one_doing))
    mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: gid(statuses(:one_doing)), kind: "DONE" })
    assert tasks(:groceries).reload.completed?

    mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: gid(statuses(:one_doing)), kind: "OPEN" })
    assert_not tasks(:groceries).reload.completed?
  end

  test "reorderStatuses needs every status exactly once" do
    ids = [ statuses(:one_done), statuses(:one_todo), statuses(:one_doing) ].map { gid(_1) }
    assert_equal [ "Done", "To do", "In progress" ], names(mutate("reorderStatuses", { ids: "[ID!]!" }, { ids: ids }))

    result = mutate("reorderStatuses", { ids: "[ID!]!" }, { ids: ids.first(2) + [ gid(statuses(:two_todo)) ] })
    assert_equal "List every status exactly once", result["errors"].first["message"]
  end

  test "deleteStatus asks where its tasks go, then moves them there, deleted ones too" do
    id = gid(statuses(:one_todo))
    mutate("updateStatus", { id: "ID!", isDefault: "Boolean" }, { id: gid(statuses(:one_doing)), isDefault: true })

    result = mutate("deleteStatus", { id: "ID!" }, { id: id })
    assert_equal [ { "path" => [ "moveTasksTo" ], "message" => "Choose where to move its 2 tasks" } ], result["errors"]

    result = mutate("deleteStatus", { id: "ID!", moveTasksTo: "ID" }, { id: id, moveTasksTo: gid(statuses(:one_done)) },
                    extra: "deletedStatusId movedTaskCount")
    assert_empty result["errors"]
    assert_equal({ "deletedStatusId" => id, "movedTaskCount" => 2 }, result.slice("deletedStatusId", "movedTaskCount"))
    assert_equal [ "In progress", "Done" ], names(result)
    assert tasks(:groceries).reload.completed?, "moved to a done status, so completed"
    assert tasks(:recent_trash).reload.completed?
    assert_equal [ "Done" ], result["statuses"].first["nextStatuses"].map { _1["name"] }, "its transitions went with it"
  end

  test "completion stays in step with the kind, after a kind change and a delete" do
    in_step = -> { Task.where(user: users(:one)).includes(:status).all? { _1.completed_at.present? == _1.status.kind_done? } }
    tasks(:groceries).move_to(statuses(:one_doing))
    mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: gid(statuses(:one_doing)), kind: "DONE" })
    assert in_step.call
    mutate("updateStatus", { id: "ID!", isDefault: "Boolean" }, { id: gid(statuses(:one_doing)), isDefault: true })
    mutate("deleteStatus", { id: "ID!", moveTasksTo: "ID" }, { id: gid(statuses(:one_done)), moveTasksTo: gid(statuses(:one_todo)) })
    assert in_step.call
    assert_not tasks(:dentist).reload.completed?
  end

  test "an unknown colour is refused by the schema" do
    body = graphql('mutation { updateStatus(id: "x", color: "chartreuse") { errors { message } } }')
    assert_match(/StatusColor/, body["errors"].first["message"])
  end

  test "reorderStatuses refuses a malformed id as data" do
    ids = [ gid(statuses(:one_todo)), gid(statuses(:one_doing)), "not-an-id" ]
    assert_equal "List every status exactly once", mutate("reorderStatuses", { ids: "[ID!]!" }, { ids: ids })["errors"].first["message"]
  end

  test "status changes tell the user's other tabs, failures don't" do
    published = []
    with_replaced(StatusEvents, :publish, ->(user, origin:) { published << [ user, origin ] }) do
      mutate("createStatus", { name: "String!" }, { name: "Review" })
      mutate("createStatus", { name: "String!" }, { name: "Done" }) # taken
      mutate("deleteStatus", { id: "ID!" }, { id: gid(statuses(:one_doing)) })
    end
    assert_equal [ [ users(:one), nil ] ] * 2, published
  end

  test "statusEvents is delivered to the owner's subscribers after commit" do
    triggered = []
    with_replaced(TaskflowSchema.subscriptions, :trigger, ->(*args, **kw) { triggered << [ args, kw ] }) do
      mutate("createStatus", { name: "String!" }, { name: "Review" })
    end
    (name, _args, payload), options = triggered.first
    assert_equal :status_events, name
    assert_equal users(:one), payload[:user]
    assert_equal({ scope: users(:one) }, options)
  end

  test "the default status can't be deleted, nor the last done one" do
    result = mutate("deleteStatus", { id: "ID!" }, { id: gid(statuses(:one_todo)) })
    assert_equal "New tasks start here: choose another starting status first", result["errors"].first["message"]

    move = { id: gid(statuses(:one_done)), moveTasksTo: gid(statuses(:one_todo)) }
    result = mutate("deleteStatus", { id: "ID!", moveTasksTo: "ID" }, move)
    assert_equal Status::LAST_DONE, result["errors"].first["message"]

    mutate("createStatus", { name: "String!", kind: "StatusKind" }, { name: "Archived", kind: "DONE" })
    assert_empty mutate("deleteStatus", { id: "ID!", moveTasksTo: "ID" }, move)["errors"]
  end

  test "the last done status can't become open" do
    result = mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: gid(statuses(:one_done)), kind: "OPEN" })
    assert_equal [ "kind" ], result["errors"].first["path"]
    assert statuses(:one_done).reload.kind_done?
  end

  test "an empty status is deleted without asking" do
    result = mutate("deleteStatus", { id: "ID!" }, { id: gid(statuses(:one_doing)) })
    assert_empty result["errors"]
    assert_equal [ "To do", "Done" ], names(result)
  end

  test "setStatusTransitions replaces where a status may move to" do
    result = mutate("setStatusTransitions", { id: "ID!", toStatusIds: "[ID!]!" },
                    { id: gid(statuses(:one_done)), toStatusIds: [ gid(statuses(:one_doing)) ] })
    assert_equal [ "In progress" ], result["statuses"].last["nextStatuses"].map { _1["name"] }

    result = mutate("setStatusTransitions", { id: "ID!", toStatusIds: "[ID!]!" },
                    { id: gid(statuses(:one_done)), toStatusIds: [ gid(statuses(:one_done)) ] })
    assert_equal "A status can't move to itself", result["errors"].first["message"]

    result = mutate("setStatusTransitions", { id: "ID!", toStatusIds: "[ID!]!" },
                    { id: gid(statuses(:one_done)), toStatusIds: [ gid(statuses(:two_todo)) ] })
    assert_equal [ { "path" => [ "toStatusIds" ], "message" => "Status not found" } ], result["errors"]
  end

  test "a user can have up to MAX_PER_USER statuses" do
    (Status::MAX_PER_USER - users(:one).statuses.count).times do |i|
      users(:one).statuses.create!(name: "Extra #{i}", position: 10 + i)
    end
    result = mutate("createStatus", { name: "String!" }, { name: "One too many" })
    assert_equal "You can have up to #{Status::MAX_PER_USER} statuses", result["errors"].first["message"]
    assert_equal Status::MAX_PER_USER, users(:one).statuses.count
  end

  test "list arguments are capped at MAX_PER_USER ids" do
    ids = Array.new(Status::MAX_PER_USER + 1) { gid(statuses(:one_doing)) }
    %w[setStatusTransitions reorderStatuses].each do |name|
      args = name == "reorderStatuses" ? "ids: $ids" : %(id: "#{gid(statuses(:one_todo))}", toStatusIds: $ids)
      body = graphql("mutation($ids: [ID!]!) { #{name}(#{args}) { errors { path message } } }", variables: { ids: ids })
      assert_nil body["errors"], name # data, not a top-level error
      assert_equal "At most #{Status::MAX_PER_USER} statuses", body.dig("data", name, "errors", 0, "message"), name
    end
  end

  # One read for the targets and one insert, however many there are.
  test "setStatusTransitions costs the same number of queries for one target or many" do
    3.times { |i| users(:one).statuses.create!(name: "Extra #{i}", position: 10 + i) }
    others = users(:one).statuses.where.not(id: statuses(:one_todo).id).map { gid(_1) }
    count = ->(targets) do
      queries = 0
      counter = ->(*, payload) { queries += 1 if payload[:name] != "SCHEMA" && payload[:sql].match?(/status(es|_transitions)/) && !payload[:sql].start_with?("SAVEPOINT", "RELEASE") }
      ActiveSupport::Notifications.subscribed(counter, "sql.active_record") do
        graphql("mutation($ids: [ID!]!) { setStatusTransitions(id: \"#{gid(statuses(:one_todo))}\", toStatusIds: $ids) { errors { message } } }",
                variables: { ids: targets })
      end
      queries
    end

    count.call(others.first(1)) # warm up (schema and statement caches)
    one = count.call(others.first(1))
    many = count.call(others)
    assert_equal one, many, "query count grew with the number of targets"
    assert_equal others.size, statuses(:one_todo).reload.next_statuses.count
  end

  test "setStatusTransitions refuses a malformed target id as data" do
    result = mutate("setStatusTransitions", { id: "ID!", toStatusIds: "[ID!]!" },
                    { id: gid(statuses(:one_done)), toStatusIds: [ "garbage" ] })
    assert_equal [ { "path" => [ "toStatusIds" ], "message" => "Status not found" } ], result["errors"]
  end

  test "another user's status is not found" do
    result = mutate("updateStatus", { id: "ID!", name: "String" }, { id: gid(statuses(:two_todo)), name: "Mine" })
    assert_equal [ { "path" => [ "id" ], "message" => "Status not found" } ], result["errors"]
    assert_equal "To do", statuses(:two_todo).reload.name
  end
end
