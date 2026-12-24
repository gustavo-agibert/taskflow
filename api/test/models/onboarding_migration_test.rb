require "test_helper"
require Rails.root.join("db/migrate/20261224140000_add_onboarded_at_to_users")

# Runs the real migration, down then up (Postgres DDL is transactional, so
# the test's transaction undoes it all): existing users count as onboarded,
# except the demo account, which keeps the tour.
class OnboardingMigrationTest < ActiveSupport::TestCase
  def migrate(direction)
    ActiveRecord::Migration.suppress_messages { AddOnboardedAtToUsers.new.migrate(direction) }
    User.reset_column_information
  end

  teardown { User.reset_column_information }

  test "down drops the column; up backfills everyone but the demo account" do
    demo = User.create!(email_address: "demo@example.com", password: "password123")

    migrate(:down)
    assert_not User.column_names.include?("onboarded_at")

    migrate(:up)
    assert users(:one).reload.onboarded_at
    assert users(:two).reload.onboarded_at
    assert_nil demo.reload.onboarded_at
  end
end
