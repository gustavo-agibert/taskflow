require "test_helper"

class StatusTest < ActiveSupport::TestCase
  test "a new user gets the default statuses and transitions" do
    user = User.create!(email_address: "new@example.com", password: "password1234")

    assert_equal [ [ "To do", "open", true ], [ "In progress", "open", false ], [ "Done", "done", true ] ],
                 user.statuses.map { [ _1.name, _1.kind, _1.default ] }
    edges = StatusTransition.joins(:from_status).where(statuses: { user_id: user.id })
      .map { [ _1.from_status.name, _1.to_status.name ] }
    assert_equal Status::DEFAULT_TRANSITIONS.sort, edges.sort
  end

  test "names are unique per user, ignoring case and spaces" do
    duplicate = users(:one).statuses.new(name: "  to   DO ", kind: :open, position: 9)
    assert_not duplicate.valid?
    assert_includes duplicate.errors[:name], "has already been taken"

    assert users(:two).statuses.new(name: "Review", kind: :open, position: 9).valid?
  end

  test "colors come from the palette" do
    status = statuses(:one_todo)
    status.color = "chartreuse"
    assert_not status.valid?
  end

  test "a transition can't join two users' statuses or a status to itself" do
    across = StatusTransition.new(from_status: statuses(:one_todo), to_status: statuses(:two_done))
    assert_not across.valid?
    to_self = StatusTransition.new(from_status: statuses(:one_todo), to_status: statuses(:one_todo))
    assert_not to_self.valid?
  end

  test "deleting a user deletes their statuses and transitions" do
    status_ids = users(:two).statuses.ids
    users(:two).destroy!
    assert_not Status.exists?(id: status_ids)
    assert_not StatusTransition.exists?(from_status_id: status_ids)
  end
end
