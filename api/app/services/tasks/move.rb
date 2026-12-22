module Tasks
  # Moves a task within its owner's manual order, directly after `after`
  # (or to the top when `after` is nil), and returns every task whose
  # position changed, so clients can update their cached positions.
  #
  # Filtered views: the client sends the visible task it dropped below.
  # Tasks hidden by the filter keep their relative order, and the moved task
  # lands right after `after` in the full list.
  #
  # Positions are dense integers renumbered on every move. Only rows whose
  # position actually changes are written, and the owner row is locked so two
  # concurrent drags from different tabs can't interleave and corrupt the
  # order. For a personal list (hundreds of rows) this is simpler and more
  # predictable than fractional/lexorank positions.
  class Move
    Error = Class.new(StandardError)

    def self.call(...) = new(...).call

    def initialize(task:, after:)
      @task = task
      @after = after
    end

    def call
      raise Error, "A task can't be moved after itself" if @after&.id == @task.id
      raise Error, "Target task not found" if @after && @after.user_id != @task.user_id

      Task.transaction do
        @task.user.lock!
        # Re-read under the lock: another tab may have deleted either task
        # since the request loaded them.
        ids = @task.user.tasks.kept.ordered_by(:manual).pluck(:id)
        raise Error, "Task not found" unless ids.delete(@task.id)

        index = @after ? ids.index(@after.id) : -1
        raise Error, "Target task not found" if index.nil?

        ids.insert(index + 1, @task.id)
        renumber(ids)
      end
    end

    private

    def renumber(ordered_ids)
      current = Task.where(id: ordered_ids).pluck(:id, :position).to_h
      changed = ordered_ids.each_with_index.reject { |id, position| current[id] == position }
      now = Time.current

      changed.each { |id, position| Task.where(id: id).update_all(position: position, updated_at: now) }
      Task.where(id: changed.map(&:first)).ordered_by(:manual).to_a
    end
  end
end
