require "test_helper"
require Rails.root.join("db/migrate/20261224140000_add_onboarded_at_to_users")

# The backfill of AddOnboardedAtToUsers: existing users count as onboarded,
# except the demo account, which keeps the tour.
class OnboardingMigrationTest < ActiveSupport::TestCase
  test "backfills existing users but not the demo account" do
    demo = User.create!(email_address: "demo@example.com", password: "password123")
    User.update_all(onboarded_at: nil)
    sql = File.read(Rails.root.join("db/migrate/20261224140000_add_onboarded_at_to_users.rb"))[/execute <<~SQL\n(.*?)^\s*SQL$/m, 1]
    ActiveRecord::Base.connection.execute(sql.sub('#{connection.quote(DEMO_EMAIL)}', ActiveRecord::Base.connection.quote(AddOnboardedAtToUsers::DEMO_EMAIL)))

    assert users(:one).reload.onboarded_at
    assert users(:two).reload.onboarded_at
    assert_nil demo.reload.onboarded_at
  end
end
