require "test_helper"

class SeedsTest < ActiveSupport::TestCase
  test "seeding resets the demo user's tour so it shows again" do
    Rails.application.load_seed
    demo = User.find_by!(email_address: "demo@example.com")
    demo.update!(onboarded_at: Time.current)

    Rails.application.load_seed
    assert_nil demo.reload.onboarded_at
  end
end
