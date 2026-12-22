# Publishes a task change to every open socket of its owner.
#
# Called after the change is committed. Delivery is best effort: a failure
# here (e.g. Redis down) must never fail the mutation that already
# succeeded, and clients refetch what they missed when they reconnect.
module TaskEvents
  KINDS = %i[created updated completed reopened deleted restored moved].freeze

  def self.publish(kind, task, after: nil)
    raise ArgumentError, "unknown task event #{kind}" unless KINDS.include?(kind)

    TaskflowSchema.subscriptions.trigger(:task_events, {}, { kind: kind, task: task, after: after }, scope: task.user)
  rescue Redis::BaseError, IOError, SystemCallError => e
    Rails.logger.warn("[TaskEvents] #{kind} for task #{task.id} not delivered: #{e.class}: #{e.message}")
  end
end
