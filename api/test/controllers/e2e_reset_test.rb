require "test_helper"

class E2eResetTest < ActionDispatch::IntegrationTest
  test "has no route outside the e2e environment" do
    post "/__e2e/reset"
    assert_response :not_found
    assert User.exists?
  end

  def run_reset(remote_addr: "127.0.0.1")
    controller = E2e::ResetsController.new
    controller.set_request!(ActionDispatch::TestRequest.create("REMOTE_ADDR" => remote_addr))
    controller.set_response!(ActionDispatch::TestResponse.new)
    controller.create
    controller.response.status
  end

  test "the controller refuses to run outside e2e even if routed" do
    assert_equal 404, run_reset
    assert User.exists?
  end

  test "empties the tables when it does run" do
    Rails.env.define_singleton_method(:e2e?) { true }
    assert_equal 204, run_reset
    assert_not User.exists?
    assert_not Task.exists?
    assert_not Status.exists?
  ensure
    Rails.env.singleton_class.remove_method(:e2e?)
  end

  test "refuses requests from other machines even in e2e" do
    Rails.env.define_singleton_method(:e2e?) { true }
    assert_equal 404, run_reset(remote_addr: "203.0.113.7")
    assert User.exists?
  ensure
    Rails.env.singleton_class.remove_method(:e2e?)
  end
end
