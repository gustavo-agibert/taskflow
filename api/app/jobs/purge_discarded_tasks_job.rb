# SHOWCASE: soft-deleted tasks only need to live long enough for "Undo", so a
# recurring Solid Queue job hard-deletes them after a retention window. A tiny
# app could skip this; it is here to show background jobs and data hygiene.
class PurgeDiscardedTasksJob < ApplicationJob
  RETENTION = 30.days

  queue_as :default

  def perform
    Task.discarded.where(discarded_at: ...RETENTION.ago).in_batches.delete_all
  end
end
