require "test_helper"
require Rails.root.join("db/migrate/20261223120000_create_statuses")

# The data part of CreateStatuses, run against users and tasks that have no
# statuses yet (as before the migration).
class MigrationBackfillTest < ActiveSupport::TestCase
  self.use_transactional_tests = true

  test "gives existing users the defaults and files their tasks by completion" do
    connection = ActiveRecord::Base.connection
    user = users(:one)
    connection.execute("ALTER TABLE tasks ALTER COLUMN status_id DROP NOT NULL")
    Task.update_all(status_id: nil)
    StatusTransition.delete_all
    Status.delete_all
    connection.execute(File.read(Rails.root.join("db/migrate/20261223120000_create_statuses.rb"))[/execute <<~SQL\n(.*?)^\s*SQL$/m, 1])

    statuses = Status.where(user: user).order(:position)
    assert_equal [ "To do", "In progress", "Done" ], statuses.map(&:name)
    assert_equal Status::DEFAULT_TRANSITIONS.sort,
                 StatusTransition.where(from_status: statuses).map { [ _1.from_status.name, _1.to_status.name ] }.sort
    Task.where(user: user).find_each do |task|
      assert_equal (task.completed_at ? "Done" : "To do"), task.status.name, task.title
    end
  end
end
