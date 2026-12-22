require "test_helper"

class GraphqlChannelTest < ActionCable::Channel::TestCase
  SUBSCRIBE = "subscription { taskEvents { kind afterId task { id title } } }"

  setup do
    @user = users(:one)
    stub_connection current_user: @user, current_session: @user.sessions.create!
    subscribe
  end

  test "subscribes to the signed-in user's task events" do
    perform :execute, "query" => SUBSCRIBE

    assert transmissions.last["more"]
    assert_nil transmissions.last.dig("result", "errors")
    # Events are routed per user: the stream is keyed by the user's GlobalID.
    assert(subscription.streams.any? { _1.include?("taskEvents") && _1.include?(@user.to_gid_param) }, subscription.streams.inspect)
  end

  test "refuses queries and mutations, which must go through POST /graphql" do
    perform :execute, "query" => "{ me { id } }"
    perform :execute, "query" => "mutation { signOut { success } }"

    transmissions.each do |message|
      assert_not message["more"]
      assert_equal "Only subscriptions are supported on this channel", message.dig("result", "errors", 0, "message")
    end
    assert @user.sessions.exists?, "the mutation must not have run"
  end

  test "accepts variables as a JSON string, and ignores malformed ones" do
    perform :execute, "query" => SUBSCRIBE, "variables" => "{}"
    perform :execute, "query" => SUBSCRIBE, "variables" => "{not json"

    assert(transmissions.all? { _1["more"] })
  end

  test "drops its subscriptions when the socket closes" do
    perform :execute, "query" => SUBSCRIBE

    assert_difference -> { TaskflowSchema.subscriptions.instance_variable_get(:@subscriptions).size }, -1 do
      unsubscribe
    end
  end
end
