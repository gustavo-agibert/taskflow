require "test_helper"

class SessionTest < ActiveSupport::TestCase
  include ActionCable::TestHelper

  test "ending a session closes that browser's sockets, whatever ended it" do
    session = users(:one).sessions.create!
    identifier = [ session.to_gid_param, users(:one).to_gid_param ].sort.join(":")

    assert_broadcasts("action_cable/#{identifier}", 1) { session.destroy }
  end
end
