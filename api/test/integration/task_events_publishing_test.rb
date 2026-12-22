require "test_helper"

# Every successful task mutation tells the user's other tabs and devices;
# failed ones (errors as data) don't.
class TaskEventsPublishingTest < ActionDispatch::IntegrationTest
  setup do
    sign_in_as users(:one)
    @events = []
    events = @events
    TaskEvents.singleton_class.alias_method :original_publish, :publish
    TaskEvents.define_singleton_method(:publish) { |kind, task, after: nil| events << [ kind, task.title, after&.title ] }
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
      [ :created, "New", nil ],
      [ :updated, "Groceries!", nil ],
      [ :completed, "Groceries!", nil ],
      [ :reopened, "Groceries!", nil ],
      [ :moved, "Groceries!", "Write quarterly report" ],
      [ :deleted, "Groceries!", nil ],
      [ :restored, "Groceries!", nil ]
    ], @events
  end

  test "nothing is published when the change is rejected" do
    mutate("createTask", 'title: ""')
    mutate("moveTask", %(id: "#{gid(tasks(:groceries))}")) # not in manual sort

    assert_empty @events
  end
end
