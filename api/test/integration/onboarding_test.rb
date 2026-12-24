require "test_helper"

class OnboardingTest < ActionDispatch::IntegrationTest
  COMPLETE = "mutation { completeOnboarding { user { onboarded } errors { message } } }"
  ME = "{ me { onboarded } }"

  test "a new user is not onboarded until completeOnboarding" do
    user = users(:one)
    sign_in_as user
    assert_equal false, graphql(ME).dig("data", "me", "onboarded")

    freeze_time do
      body = graphql(COMPLETE)
      assert_equal true, body.dig("data", "completeOnboarding", "user", "onboarded")
      assert_empty body.dig("data", "completeOnboarding", "errors")
      assert_equal Time.current, user.reload.onboarded_at
    end
    assert_equal true, graphql(ME).dig("data", "me", "onboarded")
  end

  test "completeOnboarding is idempotent: it keeps the first time" do
    user = users(:one)
    user.update!(onboarded_at: 2.days.ago.round)
    first = user.onboarded_at
    sign_in_as user

    assert_equal true, graphql(COMPLETE).dig("data", "completeOnboarding", "user", "onboarded")
    assert_equal first, user.reload.onboarded_at
  end

  test "completeOnboarding requires a signed-in user" do
    body = graphql(COMPLETE)

    assert_nil body.dig("data", "completeOnboarding")
    assert_equal "UNAUTHENTICATED", body.dig("errors", 0, "extensions", "code")
  end

  test "new sign-ups start without onboarding" do
    body = graphql(<<~GQL)
      mutation { signUp(emailAddress: "new@example.com", password: "s3cret-pass", passwordConfirmation: "s3cret-pass") { user { onboarded } } }
    GQL
    assert_equal false, body.dig("data", "signUp", "user", "onboarded")
  end
end
