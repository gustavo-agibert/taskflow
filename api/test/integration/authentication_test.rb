require "test_helper"

class AuthenticationTest < ActionDispatch::IntegrationTest
  include ActionCable::TestHelper
  SIGN_UP = <<~GQL
    mutation($email: String!, $password: String!, $confirmation: String!) {
      signUp(emailAddress: $email, password: $password, passwordConfirmation: $confirmation) {
        user { id emailAddress }
        errors { path message }
      }
    }
  GQL

  SIGN_IN = <<~GQL
    mutation($email: String!, $password: String!) {
      signIn(emailAddress: $email, password: $password) {
        user { emailAddress }
        errors { path message }
      }
    }
  GQL

  SIGN_OUT = "mutation { signOut { success errors { message } } }"
  ME = "{ me { emailAddress } }"

  test "full flow: sign up, then sign in, then sign out" do
    body = graphql(SIGN_UP, variables: { email: "Ada@Example.com", password: "s3cret-pass", confirmation: "s3cret-pass" })
    assert_equal "ada@example.com", body.dig("data", "signUp", "user", "emailAddress")
    assert_empty body.dig("data", "signUp", "errors")

    # Signing up does not sign in.
    assert_nil graphql(ME).dig("data", "me")

    body = graphql(SIGN_IN, variables: { email: "ada@example.com", password: "s3cret-pass" })
    assert_equal "ada@example.com", body.dig("data", "signIn", "user", "emailAddress")
    assert_equal "ada@example.com", graphql(ME).dig("data", "me", "emailAddress")

    assert graphql(SIGN_OUT).dig("data", "signOut", "success")
    assert_nil graphql(ME).dig("data", "me")
  end

  test "sign in sets an httpOnly, SameSite=Lax cookie backed by a session row" do
    assert_difference("Session.count", 1) { sign_in_as users(:one) }

    cookie = response.headers["Set-Cookie"]
    assert_match(/session_id=/, cookie)
    assert_match(/httponly/i, cookie)
    assert_match(/samesite=lax/i, cookie)
  end

  test "sign out destroys the session row so the old cookie stops working" do
    sign_in_as users(:one)

    assert_difference("Session.count", -1) { graphql(SIGN_OUT) }
  end

  test "sign up returns validation errors as data with field paths" do
    body = graphql(SIGN_UP, variables: { email: "bad", password: "short", confirmation: "nope" })
    errors = body.dig("data", "signUp", "errors")

    assert_nil body.dig("data", "signUp", "user")
    assert_includes errors, { "path" => [ "emailAddress" ], "message" => "Email address is invalid" }
    assert_includes errors.map { _1["path"] }, [ "password" ]
    assert_includes errors.map { _1["path"] }, [ "passwordConfirmation" ]
  end

  test "sign in with a wrong password gives one generic error" do
    body = graphql(SIGN_IN, variables: { email: users(:one).email_address, password: "wrong-pass" })

    assert_nil body.dig("data", "signIn", "user")
    assert_equal [ { "path" => nil, "message" => "Invalid email address or password" } ], body.dig("data", "signIn", "errors")
  end

  test "sign in with an unknown email gives the same generic error" do
    body = graphql(SIGN_IN, variables: { email: "nobody@example.com", password: "whatever-pass" })

    assert_equal "Invalid email address or password", body.dig("data", "signIn", "errors", 0, "message")
  end

  test "sign out requires a signed-in user" do
    body = graphql(SIGN_OUT)

    assert_equal "UNAUTHENTICATED", body.dig("errors", 0, "extensions", "code")
  end

  test "a cookie for a deleted session is treated as signed out" do
    sign_in_as users(:one)
    Session.delete_all

    assert_nil graphql(ME).dig("data", "me")
  end

  test "repeated sign-in attempts for one account are rate limited, ignoring email case" do
    5.times { graphql(SIGN_IN, variables: { email: "x@example.com", password: "wrong-pass" }) }
    5.times { graphql(SIGN_IN, variables: { email: " X@Example.COM", password: "wrong-pass" }) }

    body = graphql(SIGN_IN, variables: { email: "x@example.com", password: "wrong-pass" })
    assert_equal "RATE_LIMITED", body.dig("errors", 0, "extensions", "code")
  end

  test "one IP spraying many accounts is rate limited" do
    50.times { |i| graphql(SIGN_IN, variables: { email: "user#{i}@example.com", password: "wrong-pass" }) }

    body = graphql(SIGN_IN, variables: { email: "fresh@example.com", password: "wrong-pass" })
    assert_equal "RATE_LIMITED", body.dig("errors", 0, "extensions", "code")
  end

  test "one account attacked from rotating IPs is rate limited" do
    20.times do |i|
      post "/graphql", params: { query: SIGN_IN, variables: { email: "x@example.com", password: "wrong-pass" } },
                       as: :json, env: { "REMOTE_ADDR" => "10.0.0.#{i}" }
    end

    body = graphql(SIGN_IN, variables: { email: "x@example.com", password: "wrong-pass" })
    assert_equal "RATE_LIMITED", body.dig("errors", 0, "extensions", "code")
  end

  test "sign-ups are rate limited per IP" do
    10.times { |i| graphql(SIGN_UP, variables: { email: "new#{i}@example.com", password: "s3cret-pass", confirmation: "s3cret-pass" }) }

    body = graphql(SIGN_UP, variables: { email: "one-more@example.com", password: "s3cret-pass", confirmation: "s3cret-pass" })
    assert_equal "RATE_LIMITED", body.dig("errors", 0, "extensions", "code")
  end

  test "the whole endpoint is rate limited per IP" do
    300.times { post "/graphql", params: { query: ME }, as: :json }
    post "/graphql", params: { query: ME }, as: :json

    assert_response :too_many_requests
    assert_equal "RATE_LIMITED", response.parsed_body.dig("errors", 0, "extensions", "code")
  end

  test "the old cookie is rejected after signing out" do
    sign_in_as users(:one)
    old_cookie = cookies[:session_id]
    graphql(SIGN_OUT)

    cookies[:session_id] = old_cookie
    assert_nil graphql(ME).dig("data", "me")
  end

  test "signing in again ends the previous session" do
    sign_in_as users(:one)

    assert_no_difference("Session.count") { sign_in_as users(:two) }
    assert_equal users(:two).email_address, graphql(ME).dig("data", "me", "emailAddress")
  end

  test "sessions expire after their TTL" do
    sign_in_as users(:one)

    travel Session::TTL + 1.minute do
      assert_nil graphql(ME).dig("data", "me")
    end
  end

  test "the session cookie expires with the session" do
    sign_in_as users(:one)

    assert_match(/expires=/i, response.headers["Set-Cookie"])
  end

  test "rejects non-JSON requests (CSRF guard)" do
    post "/graphql", params: { query: SIGN_OUT }

    assert_response :unsupported_media_type
    assert_match(/application\/json/, response.parsed_body.dig("errors", 0, "message"))
  end

  test "signing out closes this browser's live-update sockets, and only those" do
    sign_in_as users(:one)
    session = users(:one).sessions.order(:id).last
    # Rails names the internal channel from the sorted identifiers.
    identifier = [ users(:one), session ].map(&:to_gid_param).sort.join(":")

    assert_broadcasts("action_cable/#{identifier}", 1) { graphql(SIGN_OUT) }
  end
end
