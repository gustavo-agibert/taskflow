# Deletes Session rows past their TTL. They are already rejected on lookup;
# this just keeps the table small. Scheduled in config/recurring.yml.
class PurgeExpiredSessionsJob < ApplicationJob
  queue_as :default

  def perform
    Session.expired.in_batches.delete_all
  end
end
