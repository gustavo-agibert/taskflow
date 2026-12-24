require "test_helper"

class TaskMutationsTest < ActionDispatch::IntegrationTest
  PAYLOAD = "task { id title description priority dueOn completed completedAt position } errors { path message }"

  setup { sign_in_as users(:one) }

  def run_mutation(name, args, variables)
    signature = args.map { |arg, type| "$#{arg}: #{type}" }.join(", ")
    call = args.keys.map { |arg| "#{arg}: $#{arg}" }.join(", ")
    graphql("mutation(#{signature}) { #{name}(#{call}) { #{PAYLOAD} } }", variables: variables).then do |body|
      body["errors"] ? body : body.dig("data", name)
    end
  end

  test "createTask creates a task for the current user" do
    result = run_mutation("createTask", { title: "String!", priority: "TaskPriority", dueOn: "ISO8601Date" },
                          { title: "Ship it", priority: "HIGH", dueOn: "2030-01-31" })

    assert_empty result["errors"]
    assert_equal({ "title" => "Ship it", "priority" => "HIGH", "dueOn" => "2030-01-31" }, result["task"].slice("title", "priority", "dueOn"))
    assert_equal users(:one), Task.order(:id).last.user
  end

  test "createTask returns validation errors as data" do
    result = run_mutation("createTask", { title: "String!" }, { title: "" })

    assert_nil result["task"]
    assert_equal [ { "path" => [ "title" ], "message" => "Title can't be blank" } ], result["errors"]
  end

  test "createTask stops at the per-user cap, counting only tasks not deleted" do
    user = users(:one)
    now = Time.current
    filler = (Task::MAX_PER_USER - user.tasks.kept.count).times.map do |i|
      { user_id: user.id, status_id: user.default_status(:open).id, title: "Filler #{i}", position: 1000 + i, priority: 1, created_at: now, updated_at: now }
    end
    Task.insert_all(filler)

    result = run_mutation("createTask", { title: "String!" }, { title: "One too many" })
    assert_nil result["task"]
    assert_equal "You can have up to 1,000 tasks. Delete some to add more.", result["errors"].first["message"]

    user.tasks.kept.first.update_columns(discarded_at: Time.current)
    assert_empty run_mutation("createTask", { title: "String!" }, { title: "Fits now" })["errors"]
  end

  test "restoreTask can't take an account past the cap" do
    user = users(:one)
    deleted = user.tasks.kept.first
    deleted.update_columns(discarded_at: Time.current)
    now = Time.current
    Task.insert_all((Task::MAX_PER_USER - user.tasks.kept.count).times.map do |i|
      { user_id: user.id, status_id: user.default_status(:open).id, title: "Filler #{i}", position: 1000 + i, priority: 1, created_at: now, updated_at: now }
    end)

    result = run_mutation("restoreTask", { id: "ID!" }, { id: gid(deleted) })
    assert_nil result["task"]
    assert_equal Task::CAP_MESSAGE, result["errors"].first["message"]
    assert deleted.reload.discarded_at, "stays deleted"
  end

  test "createTask is rate limited per account" do
    assert_empty run_mutation("createTask", { title: "String!" }, { title: "First" })["errors"]
    # The window's counter, as if the rest of the hour's creates had happened.
    Rails.cache.write("rate:CreateTask:user:#{users(:one).id}", Mutations::CreateTask::CREATES_PER_HOUR, raw: true, expires_in: 1.hour)

    body = run_mutation("createTask", { title: "String!" }, { title: "One more" })
    assert_equal "RATE_LIMITED", body.dig("errors", 0, "extensions", "code")
    assert_match(/a lot of tasks/, body.dig("errors", 0, "message"))
  end

  test "updateTask changes only the given fields and clears explicit nulls" do
    task = tasks(:groceries)
    result = run_mutation("updateTask", { id: "ID!", title: "String", dueOn: "ISO8601Date" },
                          { id: gid(task), title: "Buy more groceries", dueOn: nil })

    assert_equal "Buy more groceries", result.dig("task", "title")
    assert_nil result.dig("task", "dueOn")
    assert_equal "Milk, eggs and coffee", result.dig("task", "description")
  end

  test "completeTask is idempotent and reopenTask undoes it" do
    id = gid(tasks(:groceries))
    first = run_mutation("completeTask", { id: "ID!" }, { id: id }).dig("task", "completedAt")
    second = run_mutation("completeTask", { id: "ID!" }, { id: id }).dig("task", "completedAt")

    assert first
    assert_equal first, second
    assert_not run_mutation("reopenTask", { id: "ID!" }, { id: id }).dig("task", "completed")
  end

  test "changeTaskStatus moves along allowed transitions only" do
    args = { id: "ID!", statusId: "ID!" }
    result = run_mutation("changeTaskStatus", args, { id: gid(tasks(:groceries)), statusId: gid(statuses(:one_doing)) })
    assert_empty result["errors"]
    assert_equal statuses(:one_doing), tasks(:groceries).reload.status

    result = run_mutation("changeTaskStatus", args, { id: gid(tasks(:dentist)), statusId: gid(statuses(:one_doing)) })
    assert_equal [ { "path" => [ "statusId" ], "message" => "Status can't change from Done to In progress" } ], result["errors"]

    result = run_mutation("changeTaskStatus", args, { id: gid(tasks(:groceries)), statusId: gid(statuses(:two_done)) })
    assert_equal [ { "path" => [ "statusId" ], "message" => "Status not found" } ], result["errors"]
  end

  test "completeTask fails as data when the move to done is not allowed" do
    StatusTransition.where(from_status: statuses(:one_todo), to_status: statuses(:one_done)).delete_all
    result = run_mutation("completeTask", { id: "ID!" }, { id: gid(tasks(:groceries)) })

    assert_nil result["task"]
    assert_equal [ "status" ], result["errors"].first["path"]
  end

  test "deleteTask soft-deletes and restoreTask brings it back" do
    id = gid(tasks(:groceries))

    run_mutation("deleteTask", { id: "ID!" }, { id: id })
    assert tasks(:groceries).reload.discarded?

    assert_equal "Buy groceries", run_mutation("restoreTask", { id: "ID!" }, { id: id }).dig("task", "title")
    assert_not tasks(:groceries).reload.discarded?
  end

  test "a deleted task can't be edited, and a live task can't be restored" do
    deleted = run_mutation("completeTask", { id: "ID!" }, { id: gid(tasks(:recent_trash)) })
    live = run_mutation("restoreTask", { id: "ID!" }, { id: gid(tasks(:groceries)) })

    assert_equal "NOT_FOUND", deleted.dig("errors", 0, "extensions", "code")
    assert_equal "NOT_FOUND", live.dig("errors", 0, "extensions", "code")
  end

  MOVE = <<~GQL
    mutation($id: ID!, $afterId: ID) {
      moveTask(id: $id, afterId: $afterId) {
        task { id position }
        movedTasks { id position }
        errors { path message }
      }
    }
  GQL

  test "moveTask reorders the manual list and returns every task whose position changed" do
    users(:one).update!(sort_mode: :manual)
    result = graphql(MOVE, variables: { id: gid(tasks(:dentist)), afterId: nil }).dig("data", "moveTask")

    assert_equal 0, result.dig("task", "position")
    assert_equal tasks(:dentist), users(:one).tasks.kept.ordered_by(:manual).first
    assert_equal [ [ gid(tasks(:dentist)), 0 ], [ gid(tasks(:groceries)), 1 ], [ gid(tasks(:report)), 2 ] ],
                 result["movedTasks"].map { [ _1["id"], _1["position"] ] }
  end

  test "moveTask is refused unless the user sorts manually" do
    result = graphql(MOVE, variables: { id: gid(tasks(:dentist)), afterId: nil }).dig("data", "moveTask")

    assert_nil result["task"]
    assert_match(/manual sorting/, result.dig("errors", 0, "message"))
    assert_equal 2, tasks(:dentist).reload.position
  end

  test "moveTask reports an invalid target as a user error" do
    users(:one).update!(sort_mode: :manual)
    result = graphql(MOVE, variables: { id: gid(tasks(:report)), afterId: gid(tasks(:report)) }).dig("data", "moveTask")

    assert_equal [ "afterId" ], result.dig("errors", 0, "path")
  end

  test "updateTask with a null title or priority returns validation errors" do
    result = run_mutation("updateTask", { id: "ID!", title: "String", priority: "TaskPriority" },
                          { id: gid(tasks(:groceries)), title: nil, priority: nil })

    assert_nil result["task"]
    assert_equal [ [ "priority" ], [ "title" ] ], result["errors"].map { _1["path"] }.sort
  end

  test "updateTask stores a blank description as null" do
    result = run_mutation("updateTask", { id: "ID!", description: "String" }, { id: gid(tasks(:groceries)), description: "" })

    assert_nil result.dig("task", "description")
  end

  test "updatePreferences saves the sort mode" do
    body = graphql("mutation { updatePreferences(sortMode: DUE_DATE) { user { sortMode } errors { message } } }")

    assert_equal "DUE_DATE", body.dig("data", "updatePreferences", "user", "sortMode")
    assert users(:one).reload.sorted_by_due_date?
  end

  # IDOR: every mutation that takes a task ID must treat another user's task
  # exactly like a task that doesn't exist.
  test "no mutation can touch another user's task" do
    id = gid(tasks(:foreign))

    %w[completeTask reopenTask deleteTask restoreTask moveTask].each do |name|
      result = run_mutation(name, { id: "ID!" }, { id: id })
      assert_equal "NOT_FOUND", result.dig("errors", 0, "extensions", "code"), name
    end
    result = run_mutation("updateTask", { id: "ID!", title: "String" }, { id: id, title: "pwned" })
    assert_equal "NOT_FOUND", result.dig("errors", 0, "extensions", "code")

    assert_equal "Someone else's secret task", tasks(:foreign).reload.title
    assert_not tasks(:foreign).completed?
    assert_not tasks(:foreign).discarded?
  end

  test "an ID of the wrong type or garbage is not found" do
    [ gid(users(:one)), "garbage" ].each do |id|
      result = run_mutation("completeTask", { id: "ID!" }, { id: id })
      assert_equal "NOT_FOUND", result.dig("errors", 0, "extensions", "code")
    end
  end

  test "task mutations require a signed-in user" do
    graphql("mutation { signOut { success } }")
    result = run_mutation("createTask", { title: "String!" }, { title: "x" })

    assert_equal "UNAUTHENTICATED", result.dig("errors", 0, "extensions", "code")
  end
end
