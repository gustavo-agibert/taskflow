require "test_helper"

module ApplicationCable
  class ConnectionTest < ActionCable::Connection::TestCase
    test "connects with the user of a valid session cookie" do
      cookies.signed[:session_id] = users(:one).sessions.create!.id

      connect

      assert_equal users(:one), connection.current_user
      assert_equal users(:one).sessions.last, connection.current_session
    end

    test "rejects a connection without a session" do
      assert_reject_connection { connect }
    end

    test "rejects a cookie for a deleted session" do
      session = users(:one).sessions.create!
      cookies.signed[:session_id] = session.id
      session.destroy

      assert_reject_connection { connect }
    end

    test "rejects an unsigned (forged) cookie" do
      cookies[:session_id] = users(:one).sessions.create!.id

      assert_reject_connection { connect }
    end

    test "rejects an expired session" do
      cookies.signed[:session_id] = users(:one).sessions.create!(created_at: (Session::TTL + 1.day).ago).id

      assert_reject_connection { connect }
    end
  end
end
