module Tasks
  # Moves a task within its owner's manual order, directly after `after`
  # (or to the top when `after` is nil).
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
      validate!

      Task.transaction do
        @task.user.lock!
        ids = @task.user.tasks.kept.ordered_by(:manual).pluck(:id)
        ids.delete(@task.id)
        ids.insert(@after ? ids.index(@after.id) + 1 : 0, @task.id)
        renumber(ids)
      end

      @task.reload
    end

    private

    def validate!
      return if @after.nil?
      raise Error, "A task can't be moved after itself" if @after.id == @task.id
      raise Error, "Target task not found" unless @after.user_id == @task.user_id && !@after.discarded?
    end

    def renumber(ordered_ids)
      current = Task.where(id: ordered_ids).pluck(:id, :position).to_h
      now = Time.current

      ordered_ids.each_with_index do |id, position|
        next if current[id] == position

        Task.where(id: id).update_all(position: position, updated_at: now)
      end
    end
  end
end
