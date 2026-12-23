require "test_helper"

# Every successful task mutation tells the user's other tabs and devices;
# failed ones (errors as data) don't.
class TaskEventsPublishingTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:one)
    @events = []
    events = @events
    TaskEvents.singleton_class.alias_method :original_publish, :publish
    TaskEvents.define_singleton_method(:publish) { |kind, task, after: nil, origin: nil| events << [ kind, task.title, after&.title, origin ] }
  end

  teardown { TaskEvents.singleton_class.alias_method :publish, :original_publish }

  def mutate(field, args) = graphql("mutation { #{field}(#{args}) { errors { message } } }")

  test "each task mutation publishes its event" do
    users(:one).sorted_by_manual!
    mutate("createTask", 'title: "New"')
    mutate("updateTask", %(id: "#{gid(tasks(:groceries))}", title: "Groceries!"))
    mutate("completeTask", %(id: "#{gid(tasks(:groceries))}"))
    mutate("reopenTask", %(id: "#{gid(tasks(:groceries))}"))
    mutate("moveTask", %(id: "#{gid(tasks(:groceries))}", afterId: "#{gid(tasks(:report))}"))
    mutate("deleteTask", %(id: "#{gid(tasks(:groceries))}"))
    mutate("restoreTask", %(id: "#{gid(tasks(:groceries))}"))

    assert_equal [
      [ :created, "New", nil, nil ],
      [ :updated, "Groceries!", nil, nil ],
      [ :completed, "Groceries!", nil, nil ],
      [ :reopened, "Groceries!", nil, nil ],
      [ :moved, "Groceries!", "Write quarterly report", nil ],
      [ :deleted, "Groceries!", nil, nil ],
      [ :restored, "Groceries!", nil, nil ]
    ], @events
  end

  test "changeTaskStatus publishes by kind: completed or reopened across open/done, else updated" do
    change = ->(status) { mutate("changeTaskStatus", %(id: "#{gid(tasks(:groceries))}", statusId: "#{gid(statuses(status))}")) }
    change.(:one_doing)
    change.(:one_done)
    change.(:one_todo)
    change.(:one_todo) # staying put is allowed: an update
    mutate("changeTaskStatus", %(id: "#{gid(tasks(:dentist))}", statusId: "#{gid(statuses(:one_doing))}")) # not allowed

    assert_equal %i[updated completed reopened updated], @events.map(&:first)
  end

  test "events name the tab that caused them, from X-Client-Id" do
    query = "mutation { completeTask(id: \"#{gid(tasks(:groceries))}\") { errors { message } } }"
    post "/graphql", params: { query: query }, as: :json, headers: { "X-Client-Id" => "tab-1" }
    post "/graphql", params: { query: query }, as: :json, headers: { "X-Client-Id" => "<script>" }

    assert_equal [ "tab-1", nil ], @events.map(&:last)
  end

  test "nothing is published when the change is rejected" do
    mutate("createTask", 'title: ""')
    mutate("moveTask", %(id: "#{gid(tasks(:groceries))}")) # not in manual sort

    assert_empty @events
  end
end
