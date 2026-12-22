require "test_helper"

module ApplicationCable
  class ConnectionTest < ActionCable::Connection::TestCase
    test "connects with the user of a valid session cookie" do
      session = users(:one).sessions.create!
      cookies.signed[:session_id] = session.id

      connect

      assert_equal users(:one), connection.current_user
    end

    test "rejects a connection without a session" do
      assert_reject_connection { connect }
    end
  end
end
