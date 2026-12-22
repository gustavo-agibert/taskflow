# A signed-in browser. Stored server-side so a sign-out (or a stolen cookie)
# can be revoked by deleting the row.
class Session < ApplicationRecord
  belongs_to :user
end
