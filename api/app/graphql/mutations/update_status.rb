# frozen_string_literal: true

module Mutations
  # Renames, recolours, changes the kind of, or makes default a status.
  # The default is where new tasks start: always exactly one, and always an
  # open status. Making one the default takes it from the other; the
  # default itself can't be un-defaulted or become done (choose another
  # starting status first), and a done status can't be the default. The
  # last done status can't become open either.
  class UpdateStatus < StatusMutation
    argument :id, ID, required: true
    argument :name, String, required: false
    argument :color, Types::StatusColorEnum, required: false
    argument :kind, Types::StatusKindEnum, required: false
    argument :is_default, Boolean, required: false

    field :status, Types::StatusType, null: true

    def resolve(id:, name: nil, color: nil, kind: nil, is_default: nil)
      locked do
        status = find_status!(id)
        if status.default?
          refused = [ ("kind" if kind && kind != status.kind), ("isDefault" if is_default == false) ].compact
          throw :failed, failure(refused.first, "New tasks start here: choose another starting status first") if refused.any?
        end
        throw :failed, failure("kind", Status::LAST_DONE) if kind == "open" && status.last_done?

        status.assign_attributes({ name: name, color: color, kind: kind }.compact)
        kind_changed = status.kind_changed?
        if is_default && !status.default?
          throw :failed, failure("isDefault", "New tasks can only start in an open status") unless status.kind_open?

          current_user.statuses.where(default: true).update_all(default: false)
          status.default = true
        end
        status.save or invalid(status)
        sync_completion(status) if kind_changed
        success(status: status.reload)
      end
    end

    private

    # Tasks already in the status become completed (or not) with it.
    def sync_completion(status)
      tasks = status.tasks
      if status.kind_done?
        tasks.where(completed_at: nil).update_all(completed_at: Time.current, updated_at: Time.current)
      else
        tasks.where.not(completed_at: nil).update_all(completed_at: nil, updated_at: Time.current)
      end
    end
  end
end
