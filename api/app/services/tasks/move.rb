module Tasks
  # Moves a task within its owner's manual order, directly after `after`
  # (or to the top when `after` is nil), and returns every task whose
  # position changed, so clients can update their cached positions.
  #
  # Filtered views: the client sends the visible task it dropped below.
  # Tasks hidden by the filter keep their relative order, and the moved task
  # lands right after `after` in the full list.
  #
  # Only the tasks between the old and the new spot change: they swap the
  # position values that slice already had, so every other row keeps its
  # number. That matters for pagination: a keyset cursor holds the position
  # of the last loaded row, and renumbering the whole list (e.g. closing the
  # gaps soft-deletes leave) would make a client's next page skip or repeat
  # tasks. Duplicate positions (only from legacy data) fall back to a dense
  # renumber. The owner row is locked so two concurrent drags from
  # different tabs can't interleave and corrupt the order.
  #
  # A constant number of queries whatever the distance: lock, one read of
  # the order, one UPDATE for the whole window, one read of the moved rows.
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
        rows = @task.user.tasks.kept.ordered_by(:manual).pluck(:id, :position)
        old_ids = rows.map(&:first)
        from = old_ids.index(@task.id) or raise Error, "Task not found"

        ids = old_ids - [ @task.id ]
        index = @after ? ids.index(@after.id) : -1
        raise Error, "Target task not found" if index.nil?

        ids.insert(index + 1, @task.id)
        positions = rows.map(&:last)
        to = ids.index(@task.id)
        window = [ from, to ].min..[ from, to ].max
        if positions.uniq.size != positions.size
          # Legacy duplicates: renumber the whole list (still one UPDATE), or
          # rows outside the window could keep colliding values.
          positions = (0...ids.size).to_a
          window = 0..(ids.size - 1)
        end
        write(ids[window].zip(positions[window]), positions_under_lock: rows.to_h)
      end
    end

    private

    # Writes the rows whose position actually changes, in one statement:
    # position = CASE id WHEN … THEN … END (positions aren't unique, so the
    # rows can swap values in a single UPDATE).
    # positions_under_lock: id => position as read after taking the lock, so
    # only real changes are written. Never pass positions read earlier.
    def write(assignments, positions_under_lock:)
      changed = assignments.reject { |id, position| positions_under_lock[id] == position }
      return [] if changed.empty?

      table = Task.arel_table
      positions = changed.reduce(Arel::Nodes::Case.new(table[:id])) do |node, (id, position)|
        node.when(id).then(position)
      end
      # The WHERE lists exactly the ids in the CASE: no row falls through to
      # NULL (position is NOT NULL).
      Task.where(id: changed.map(&:first)).update_all(position: positions, updated_at: Time.current)
      Task.where(id: changed.map(&:first)).ordered_by(:manual).to_a
    end
  end
end
