# A signed-in browser. Stored server-side so a sign-out (or a stolen cookie)
# can be revoked by deleting the row.
class Session < ApplicationRecord
  # Absolute lifetime: a stolen cookie stops working after this, even if the
  # user never signs out.
  TTL = 2.weeks

  belongs_to :user

  scope :active, -> { where(created_at: TTL.ago..) }
  scope :expired, -> { where(created_at: ...TTL.ago) }

  # Live updates stop with the session, however it ends (sign-out, the user
  # deleted): close exactly this browser's sockets, not the user's other
  # devices. Rows removed without callbacks (the expiry purge) are caught
  # by the sockets' own periodic check (ApplicationCable::Channel).
  after_destroy_commit :disconnect_sockets

  def disconnect_sockets
    ActionCable.server.remote_connections.where(current_user: user, current_session: self).disconnect(reconnect: false)
  end
end
