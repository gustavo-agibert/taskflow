# Tells the user's other tabs and devices that their statuses changed:
# created, renamed, recoloured, reordered, re-defaulted, transitions set,
# or deleted (with its tasks moved). One coarse event, because such a
# change can touch many tasks at once (a kind change completes them all; a
# delete moves them): clients replace their status list from the event and
# refetch their tasks and counts. Same delivery rules as TaskEvents: after
# commit, best effort.
module StatusEvents
  def self.publish(user, origin: nil)
    ActiveRecord.after_all_transactions_commit do
      TaskflowSchema.subscriptions.trigger(:status_events, {}, { user: user, origin: origin }, scope: user)
    rescue StandardError => e
      Rails.logger.warn("[StatusEvents] for user #{user.id} not delivered: #{e.class}: #{e.message}")
      Sentry.capture_exception(e) if Sentry.initialized?
    end
  end
end
