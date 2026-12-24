require "test_helper"

class UserTest < ActiveSupport::TestCase
  def build(**attrs)
    User.new({ email_address: "new@example.com", password: "s3cret-pass", password_confirmation: "s3cret-pass" }.merge(attrs))
  end

  test "is valid with an email and a long enough password" do
    assert build.valid?
  end

  test "refuses a common password, whatever its case" do
    user = build(password: "Password123", password_confirmation: "Password123")
    assert_not user.valid?
    assert_includes user.errors[:password], "is too common. Choose one that's harder to guess"
  end

  test "lets the public demo account keep its published password, and only that one" do
    assert build(email_address: "demo@example.com", password: "password123", password_confirmation: "password123").valid?
    assert_not build(email_address: "demo@example.com", password: "qwertyuiop", password_confirmation: "qwertyuiop").valid?
  end

  test "downcases and strips email_address" do
    assert_equal "downcased@example.com", build(email_address: " DOWNCASED@EXAMPLE.COM ").email_address
  end

  test "requires a well-formed email address" do
    user = build(email_address: "not-an-email")

    assert_not user.valid?
    assert_includes user.errors[:email_address], "is invalid"
  end

  test "rejects an email already taken, ignoring case" do
    user = build(email_address: users(:one).email_address.upcase)

    assert_not user.valid?
    assert_includes user.errors[:email_address], "has already been taken"
  end

  test "requires at least 8 password characters" do
    user = build(password: "short", password_confirmation: "short")

    assert_not user.valid?
    assert_includes user.errors[:password], "is too short (minimum is 8 characters)"
  end

  test "rejects passwords longer than bcrypt's 72 bytes, even under 72 characters" do
    password = "é" * 40 # 40 characters, 80 bytes
    user = build(password: password, password_confirmation: password)

    assert_not user.valid?
    assert_includes user.errors[:password], "is too long (maximum is 72 bytes)"
  end

  test "requires the confirmation to match" do
    assert_not build(password_confirmation: "different-pass").valid?
  end

  test "destroys its sessions with it" do
    user = users(:one)
    user.sessions.create!

    assert_difference("Session.count", -1) { user.destroy }
  end
end
