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
  end

  test "createStatus adds one at the end" do
    result = mutate("createStatus", { name: "String!", kind: "StatusKind", color: "String" },
                    { name: "Review", kind: "OPEN", color: "violet" })

    assert_empty result["errors"]
    assert_equal [ "To do", "In progress", "Done", "Review" ], names(result)
    assert_equal({ "color" => "violet", "position" => 3, "nextStatuses" => [] }, result["statuses"].last.slice("color", "position", "nextStatuses"))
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
    assert_equal [ [ "To do", false ], [ "Doing", true ], [ "Done", true ] ], result["statuses"].map { [ _1["name"], _1["isDefault"] ] }
  end

  test "the default status can't lose its default or change kind" do
    id = gid(statuses(:one_todo))
    assert_equal "Make another open status the default first",
                 mutate("updateStatus", { id: "ID!", isDefault: "Boolean" }, { id: id, isDefault: false })["errors"].first["message"]
    assert_equal [ "kind" ], mutate("updateStatus", { id: "ID!", kind: "StatusKind" }, { id: id, kind: "DONE" })["errors"].first["path"]
    assert statuses(:one_todo).reload.kind_open?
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
    assert_equal [ { "path" => [ "moveTasksTo" ], "message" => "Choose where to move its 4 tasks" } ], result["errors"]

    result = mutate("deleteStatus", { id: "ID!", moveTasksTo: "ID" }, { id: id, moveTasksTo: gid(statuses(:one_done)) },
                    extra: "deletedStatusId movedTaskCount")
    assert_empty result["errors"]
    assert_equal({ "deletedStatusId" => id, "movedTaskCount" => 4 }, result.slice("deletedStatusId", "movedTaskCount"))
    assert_equal [ "In progress", "Done" ], names(result)
    assert tasks(:groceries).reload.completed?, "moved to a done status, so completed"
    assert tasks(:recent_trash).reload.completed?
    assert_equal [ "Done" ], result["statuses"].first["nextStatuses"].map { _1["name"] }, "its transitions went with it"
  end

  test "a default status can't be deleted" do
    result = mutate("deleteStatus", { id: "ID!" }, { id: gid(statuses(:one_done)) })
    assert_equal "Make another done status the default first", result["errors"].first["message"]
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

  test "another user's status is not found" do
    result = mutate("updateStatus", { id: "ID!", name: "String" }, { id: gid(statuses(:two_todo)), name: "Mine" })
    assert_equal [ { "path" => [ "id" ], "message" => "Status not found" } ], result["errors"]
    assert_equal "To do", statuses(:two_todo).reload.name
  end
end
