# A signed-in browser. Stored server-side so a sign-out (or a stolen cookie)
# can be revoked by deleting the row.
class Session < ApplicationRecord
  # Absolute lifetime: a stolen cookie stops working after this, even if the
  # user never signs out.
  TTL = 2.weeks

  belongs_to :user

  scope :active, -> { where(created_at: TTL.ago..) }
  scope :expired, -> { where(created_at: ...TTL.ago) }
end
