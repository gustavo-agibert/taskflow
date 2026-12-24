require "test_helper"

class SeedsTest < ActiveSupport::TestCase
  test "seeding resets the demo user's tour so it shows again" do
    Rails.application.load_seed
    demo = User.find_by!(email_address: "demo@example.com")
    demo.update!(onboarded_at: Time.current)

    Rails.application.load_seed
    assert_nil demo.reload.onboarded_at
  end

  test "seeding puts the shared demo account back as it started" do
    Rails.application.load_seed
    demo = User.find_by!(email_address: "demo@example.com")
    demo.tasks.create!(title: "Left by a visitor")
    demo.statuses.create!(name: "Visitor's", kind: :open, color: "red", position: 9)
    demo.default_status(:open).update!(name: "Renamed")
    demo.update!(sort_mode: :priority)

    Rails.application.load_seed
    demo.reload
    assert_equal [ "To do", "In progress", "Done" ], demo.statuses.map(&:name)
    assert_equal 6, demo.tasks.count
    assert_not demo.tasks.exists?(title: "Left by a visitor")
    assert demo.sorted_by_newest?
    assert StatusTransition.where(from_status: demo.statuses).count.positive?
  end

  test "seeding takes the demo address back with its published password and signs visitors out" do
    squatter = User.create!(email_address: "demo@example.com", password: "squatters-pass", password_confirmation: "squatters-pass")
    squatter.sessions.create!

    Rails.application.load_seed
    assert User.authenticate_by(email_address: "demo@example.com", password: "password123")
    assert_empty squatter.reload.sessions
  end
end
