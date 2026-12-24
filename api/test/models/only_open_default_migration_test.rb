require "test_helper"
require Rails.root.join("db/migrate/20261224150000_only_open_statuses_are_default")

# Runs the real migration, down then up, inside the test's transaction.
class OnlyOpenDefaultMigrationTest < ActiveSupport::TestCase
  def migrate(direction)
    ActiveRecord::Migration.suppress_messages { OnlyOpenStatusesAreDefault.new.migrate(direction) }
  end

  test "down gives each user a done default back; up takes it away and forbids it" do
    migrate(:down)
    assert statuses(:one_done).reload.default?
    assert statuses(:two_done).reload.default?

    migrate(:up)
    assert_not statuses(:one_done).reload.default?
    assert statuses(:one_todo).reload.default?
    assert_raises(ActiveRecord::StatementInvalid) { statuses(:one_done).update_columns(default: true) }
  end

  test "up gives a user without a starting status their first open one" do
    migrate(:down)
    statuses(:one_todo).update_columns(default: false)

    migrate(:up)
    assert statuses(:one_todo).reload.default?
  end
end
