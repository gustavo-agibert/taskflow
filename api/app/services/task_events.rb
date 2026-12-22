# Publishes a task change to every open socket of its owner.
#
# SHOWCASE: live sync across tabs and devices (GraphQL subscriptions over
# Action Cable and Redis) is more than a personal task list needs; a
# refetch on focus would do. It is here to show real-time delivery done
# carefully: per-user scoping, after-commit publishing, socket limits and
# session checks (see GraphqlChannel), and catch-up after reconnects.
#
# Delivery waits for the surrounding transaction (if any) to commit, so no
# tab is told about a change it can't read yet, or one that was rolled
# back. It is best effort: a failure here (e.g. Redis down) must never fail
# the mutation that already succeeded, and clients refetch what they missed
# when they reconnect.
module TaskEvents
  KINDS = %i[created updated completed reopened deleted restored moved].freeze

  # after: MOVED only, the task it now follows. Sent as its ID, not the
  # record, so the event survives that task being deleted meanwhile.
  # origin: the browser tab that made the change, so it can skip its own
  # echo (it applied the change already).
  def self.publish(kind, task, after: nil, origin: nil)
    raise ArgumentError, "unknown task event #{kind}" unless KINDS.include?(kind)

    payload = {
      kind: kind,
      task: task,
      after_id: after && TaskflowSchema.id_from_object(after, Types::TaskType, nil),
      origin: origin
    }
    ActiveRecord.after_all_transactions_commit { deliver(payload, task) }
  end

  def self.deliver(payload, task)
    TaskflowSchema.subscriptions.trigger(:task_events, {}, payload, scope: task.user)
  rescue StandardError => e
    Rails.logger.warn("[TaskEvents] #{payload[:kind]} for task #{task.id} not delivered: #{e.class}: #{e.message}")
    Sentry.capture_exception(e) if Sentry.initialized?
  end
  private_class_method :deliver
end
