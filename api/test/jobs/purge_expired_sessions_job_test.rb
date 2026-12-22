require "test_helper"

class PurgeExpiredSessionsJobTest < ActiveJob::TestCase
  test "deletes only sessions past their TTL" do
    fresh = users(:one).sessions.create!
    users(:one).sessions.create!(created_at: (Session::TTL + 1.day).ago)

    PurgeExpiredSessionsJob.perform_now

    assert_equal [ fresh ], Session.all.to_a
  end
end
