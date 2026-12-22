require "test_helper"

class TasksQueryTest < ActionDispatch::IntegrationTest
  TASKS = <<~GQL
    query($status: TaskStatus, $search: String, $sort: SortMode, $first: Int, $after: String) {
      tasks(status: $status, search: $search, sort: $sort, first: $first, after: $after) {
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

  test "filters by status" do
    assert_equal [ "Book dentist appointment" ], titles(status: "COMPLETED")
    assert_equal 2, titles(status: "PENDING").size
  end

  test "searches title and description without leaking other users' matches" do
    assert_equal [ "Buy groceries" ], titles(search: "groceries")
  end

  test "uses the saved sort mode unless one is given" do
    users(:one).update!(sort_mode: :priority)

    assert_equal "Write quarterly report", titles.first
    assert_equal "Buy groceries", titles(sort: "MANUAL").first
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

  test "counts tasks per status, honoring search" do
    counts = graphql("{ taskCounts { all pending completed } }").dig("data", "taskCounts")
    assert_equal({ "all" => 3, "pending" => 2, "completed" => 1 }, counts)

    counts = graphql('{ taskCounts(search: "dentist") { all pending completed } }').dig("data", "taskCounts")
    assert_equal({ "all" => 1, "pending" => 0, "completed" => 1 }, counts)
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
