require "test_helper"

class TasksQueryTest < ActionDispatch::IntegrationTest
  TASKS = <<~GQL
    query($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {
      tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {
        nodes { id title completed overdue priority dueOn }
        pageInfo { hasNextPage endCursor }
      }
    }
  GQL

  setup { sign_in_as users(:one) }

  def titles(**variables)
    body = graphql(TASKS, variables: variables)
    assert_nil body["errors"], body["errors"].inspect
    body.dig("data", "tasks", "nodes").map { _1["title"] }
  end

  test "lists only the user's own, non-deleted tasks" do
    assert_equal 3, titles.size
    assert_not_includes titles, "Someone else's secret task"
    assert_not_includes titles, "Deleted a moment ago"
  end

  test "searches title and description without leaking other users' matches" do
    assert_equal [ "Buy groceries" ], titles(search: "groceries")
  end

  test "uses the saved sort mode unless one is given" do
    users(:one).update!(sort_mode: :priority)

    assert_equal "Write quarterly report", titles.first
    assert_equal "Buy groceries", titles(sort: "MANUAL").first
  end

  # The server half of the guarantee: a move only renumbers the rows between
  # the old and new spot, so a cursor on any other row stays valid. (A move
  # that involves the cursor's own row is handled by the client refetching.)
  test "a reorder above the cursor doesn't make the next page skip tasks" do
    users(:one).sorted_by_manual!
    tasks(:report).update_columns(position: 10)
    tasks(:dentist).update_columns(position: 20) # gaps, as soft-deletes leave them
    users(:one).tasks.create!(title: "Walk the dog").update_columns(position: 30)
    first = graphql(TASKS, variables: { sort: "MANUAL", first: 3 }).dig("data", "tasks")

    moved = graphql("mutation($id: ID!, $after: ID) { moveTask(id: $id, afterId: $after) { errors { message } } }",
                    variables: { id: gid(tasks(:groceries)), after: gid(tasks(:report)) })
    assert_empty moved.dig("data", "moveTask", "errors")

    assert_equal [ "Walk the dog" ], titles(sort: "MANUAL", first: 3, after: first.dig("pageInfo", "endCursor"))
  end

  test "paginates with cursors" do
    first = graphql(TASKS, variables: { sort: "MANUAL", first: 2 }).dig("data", "tasks")
    assert first.dig("pageInfo", "hasNextPage")

    rest = titles(sort: "MANUAL", first: 2, after: first.dig("pageInfo", "endCursor"))
    assert_equal [ "Book dentist appointment" ], rest
  end

  test "rejects absurd page sizes through query complexity" do
    body = graphql(TASKS, variables: { first: 1000 })

    assert_match(/exceeds max complexity/, body.dig("errors", 0, "message"))
  end

  test "never returns more than the max page size" do
    101.times { |i| users(:one).tasks.create!(title: "Task #{i}") }
    body = graphql("{ tasks(first: 500) { nodes { id } } }")

    assert_equal 100, body.dig("data", "tasks", "nodes").size
  end

  # The reason for keyset cursors: with offset cursors, completing a task
  # between page loads would shift the list and silently skip a task.
  test "pages stay correct when the list changes between page loads" do
    todo = gid(statuses(:one_todo))
    first = graphql(TASKS, variables: { statusId: todo, sort: "MANUAL", first: 1 }).dig("data", "tasks")
    assert_equal [ "Buy groceries" ], first["nodes"].map { _1["title"] }

    tasks(:groceries).move_to(statuses(:one_done))                    # leaves the To do list
    users(:one).tasks.create!(title: "Brand new")  # lands at the top

    assert_equal [ "Write quarterly report" ],
                 titles(statusId: todo, sort: "MANUAL", first: 5, after: first.dig("pageInfo", "endCursor"))
  end

  test "keyset pagination walks every sort order without gaps or duplicates" do
    5.times { |i| users(:one).tasks.create!(title: "Extra #{i}", due_on: (i.even? ? Date.current + i : nil), priority: i % 3) }

    %w[MANUAL NEWEST DUE_DATE PRIORITY].each do |sort|
      expected = titles(sort: sort, first: 100)
      seen = []
      cursor = nil
      loop do
        page = graphql(TASKS, variables: { sort: sort, first: 2, after: cursor }).dig("data", "tasks")
        seen.concat(page["nodes"].map { _1["title"] })
        break unless page.dig("pageInfo", "hasNextPage")

        cursor = page.dig("pageInfo", "endCursor")
      end

      assert_equal expected, seen, "paging #{sort}"
    end
  end

  test "rejects a cursor from another sort order, a tampered cursor and backward paging" do
    cursor = graphql(TASKS, variables: { sort: "MANUAL", first: 1 }).dig("data", "tasks", "pageInfo", "endCursor")

    assert_match(/different sort order/, graphql(TASKS, variables: { sort: "NEWEST", after: cursor }).dig("errors", 0, "message"))
    assert_match(/Invalid cursor/, graphql(TASKS, variables: { after: Base64.strict_encode64("{\"s\":\"newest\",\"v\":[1]}") }).dig("errors", 0, "message"))
    assert_match(/Invalid cursor/, graphql(TASKS, variables: { after: "garbage" }).dig("errors", 0, "message"))
    assert_match(/Invalid cursor/, graphql(TASKS, variables: { after: Base64.strict_encode64("[1, 2]") }).dig("errors", 0, "message"))
    bad_date = Base64.strict_encode64('{"s":"due_date","v":["not-a-date",1,1]}')
    assert_match(/Invalid cursor/, graphql(TASKS, variables: { sort: "DUE_DATE", after: bad_date }).dig("errors", 0, "message"))
    assert_match(/forward pagination/, graphql("{ tasks(last: 1) { nodes { id } } }").dig("errors", 0, "message"))
  end

  test "a cursor with values of the wrong type is invalid, not a database error" do
    [
      [ "MANUAL", { s: "manual", v: [ [ 1, 2 ], 1 ] } ],
      [ "MANUAL", { s: "manual", v: [ "abc", 1 ] } ],
      [ "MANUAL", { s: "manual", v: [ { "a" => 1 }, 1 ] } ],
      [ "NEWEST", { s: "newest", v: [ "2030-01-01T00:00:00Z", "x" ] } ],
      [ "PRIORITY", { s: "priority", v: [ [ 1 ], "9999-12-31", 1 ] } ]
    ].each do |sort, payload|
      body = graphql(TASKS, variables: { sort: sort, after: Base64.strict_encode64(payload.to_json) })
      assert_response :success
      assert_match(/Invalid cursor/, body.dig("errors", 0, "message"), payload.inspect)
    end
  end

  test "limits the search term length" do
    body = graphql(TASKS, variables: { search: "x" * 201 })

    assert_match(/too long/, body.dig("errors", 0, "message"))
  end

  test "nodes resolves a mix of IDs in one request, nulls for what isn't yours" do
    ids = [ gid(tasks(:report)), gid(tasks(:foreign)), "garbage", gid(users(:one)), gid(tasks(:groceries)) ]
    body = graphql("query($ids: [ID!]!) { nodes(ids: $ids) { id } }", variables: { ids: ids })

    assert_equal [ ids[0], nil, nil, ids[3], ids[4] ], body.dig("data", "nodes").map { _1&.dig("id") }
  end

  test "nodes accepts at most 100 IDs" do
    body = graphql("query($ids: [ID!]!) { nodes(ids: $ids) { id } }", variables: { ids: Array.new(101) { "x" } })

    assert_match(/too long/, body.dig("errors", 0, "message"))
  end

  test "requires a signed-in user" do
    graphql("mutation { signOut { success } }")
    body = graphql(TASKS)

    assert_equal "UNAUTHENTICATED", body.dig("errors", 0, "extensions", "code")
  end

  test "node resolves the user's own task" do
    body = graphql("query($id: ID!) { node(id: $id) { ... on Task { title } } }", variables: { id: gid(tasks(:groceries)) })

    assert_equal "Buy groceries", body.dig("data", "node", "title")
  end

  test "node returns null for another user's task, a deleted task or garbage" do
    [ gid(tasks(:foreign)), gid(tasks(:recent_trash)), "not-an-id", gid(users(:two)) ].each do |id|
      body = graphql("query($id: ID!) { node(id: $id) { id } }", variables: { id: id })

      assert_nil body.dig("data", "node"), "expected null for #{id}"
      assert_nil body["errors"], "expected no error for #{id}"
    end
  end

  test "node resolves the current user" do
    body = graphql("query($id: ID!) { node(id: $id) { ... on User { emailAddress } } }", variables: { id: gid(users(:one)) })

    assert_equal users(:one).email_address, body.dig("data", "node", "emailAddress")
  end
end
