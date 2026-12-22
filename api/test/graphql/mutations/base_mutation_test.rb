require "test_helper"

class BaseMutationTest < ActiveSupport::TestCase
  test "maps attribute errors to camelCased paths and base errors to no path" do
    user = User.new
    user.errors.add(:email_address, :invalid)
    user.errors.add(:base, "Something about the whole form")

    errors = Mutations::BaseMutation.allocate.send(:errors_from, user)

    assert_equal [ "emailAddress" ], errors.first[:path]
    assert_equal({ path: nil, message: "Something about the whole form" }, errors.last)
  end
end
