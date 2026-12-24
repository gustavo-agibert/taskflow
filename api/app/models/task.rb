class Task < ApplicationRecord
  include Discardable

  SEARCH_MAX_LENGTH = 200
  # Per user, not counting deleted ones: plenty for a task list, and a bound
  # on what one account (the public demo included) can store.
  MAX_PER_USER = 1_000
  CAP_MESSAGE = "You can have up to #{MAX_PER_USER.to_fs(:delimited)} tasks. Delete some to add more."

  # One sort key of a keyset ordering. `sql` must be non-null (NULLs are
  # mapped with COALESCE), so keyset comparisons stay simple and correct.
  SortKey = Data.define(:sql, :direction, :reader, :caster)

  FAR_FUTURE = Date.new(9999, 12, 31) # stands in for "no due date" so undated tasks sort last
  DUE = SortKey.new(sql: "COALESCE(tasks.due_on, DATE '9999-12-31')", direction: :asc,
                    reader: ->(task) { (task.due_on || FAR_FUTURE).iso8601 }, caster: ->(value) { Date.iso8601(value) })
  # Cursor values come from the client: cast strictly (Integer("x") raises),
  # so a tampered cursor is "invalid", never a database error.
  INT = ->(value) { Integer(value) }
  ID_ASC = SortKey.new(sql: "tasks.id", direction: :asc, reader: :id.to_proc, caster: INT)

  # Every ordering ends with id, so it is total: no ties, which makes both
  # the order and keyset cursors stable.
  SORT_KEYS = {
    "manual" => [
      SortKey.new(sql: "tasks.position", direction: :asc, reader: :position.to_proc, caster: INT),
      ID_ASC
    ],
    "newest" => [
      SortKey.new(sql: "tasks.created_at", direction: :desc,
                  reader: ->(task) { task.created_at.utc.iso8601(6) }, caster: ->(value) { Time.iso8601(value) }),
      SortKey.new(sql: "tasks.id", direction: :desc, reader: :id.to_proc, caster: INT)
    ],
    "due_date" => [
      DUE,
      SortKey.new(sql: "tasks.priority", direction: :desc, reader: ->(task) { Task.priorities[task.priority] }, caster: INT),
      ID_ASC
    ],
    "priority" => [
      SortKey.new(sql: "tasks.priority", direction: :desc, reader: ->(task) { Task.priorities[task.priority] }, caster: INT),
      DUE,
      ID_ASC
    ]
  }.freeze

  # ORDER BY clauses built once from the constant keys above; user input only
  # ever selects one of these by name.
  ORDER_SQL = SORT_KEYS.transform_values { |keys| keys.map { "#{_1.sql} #{_1.direction.upcase}" }.join(", ").freeze }.freeze

  belongs_to :user
  belongs_to :status


  enum :priority, { low: 0, medium: 1, high: 2 }, default: :medium, validate: true

  validates :title, presence: true, length: { maximum: 200 }
  validates :description, length: { maximum: 10_000 }

  normalizes :title, with: ->(title) { title.squish }
  normalizes :description, with: ->(description) { description.presence }

  validate :status_belongs_to_user
  validate :transition_allowed, on: :update, if: :status_id_changed?

  # New tasks start in the user's default open status.
  before_validation(on: :create) { self.status ||= user&.statuses&.find_by(kind: :open, default: true) }
  # completed_at follows the status's kind: set on entering a done status,
  # cleared on leaving one, kept while moving between done statuses.
  before_save :sync_completed_at, if: :status_id_changed?

  # New tasks go to the top of the manual order. The owner row is locked
  # (as in Tasks::Move) so concurrent creates can't take the same slot.
  # Positions may go negative over time; only their order matters.
  # The cap is checked here too, under the lock, so concurrent creates
  # can't both slip past it.
  before_create do
    user.lock!
    if user_at_cap?
      errors.add(:base, CAP_MESSAGE)
      throw :abort
    end
    self.position ||= top_position
  end

  scope :in_status, ->(status) { status ? where(status: status) : all }

  scope :search, ->(term) {
    next all if term.blank?

    pattern = "%#{sanitize_sql_like(term.strip)}%"
    where("tasks.title ILIKE :pattern OR tasks.description ILIKE :pattern", pattern: pattern)
  }

  scope :ordered_by, ->(sort_mode) { order(Arel.sql(ORDER_SQL.fetch(sort_mode.to_s))) }

  def completed? = completed_at.present?

  def overdue? = !completed? && due_on.present? && due_on < Date.current

  # The checkbox: to the default done status, or back to the default open
  # one. Idempotent (completing twice keeps the first completion time).
  # false, with an error on :status, when that transition is not allowed.
  def complete = completed? || move_to(user.default_status(:done))
  def reopen = !completed? || move_to(user.default_status(:open))

  def complete! = tap { complete or raise ActiveRecord::RecordInvalid, self }
  def reopen! = tap { reopen or raise ActiveRecord::RecordInvalid, self }

  # Checked and saved under the owner's lock (the one status changes take),
  # against the task as it is now: two tabs moving it at once, or one
  # editing the transitions meanwhile, can't let a forbidden move through.
  # The block, if given, sees the reloaded task before the move.
  def move_to(new_status)
    transaction do
      user.lock!
      reload
      yield if block_given?
      self.status = new_status
      save or raise ActiveRecord::Rollback
    end.present?
  end

  # "Undo" for a delete. The old position may be stale if the list was
  # reordered meanwhile, so a restored task goes back to the top.
  # Restoring counts toward the cap too, or deleting and restoring in
  # batches would get around it. Returns false (errors on base) when full.
  def restore!
    transaction do
      user.lock!
      if user_at_cap?
        errors.add(:base, CAP_MESSAGE)
        return false
      end
      update!(discarded_at: nil, position: top_position)
    end
    self
  end

  def user_at_cap? = user.tasks.kept.count >= MAX_PER_USER

  private

  def status_belongs_to_user
    errors.add(:status, "is not found") if status && status.user_id != user_id
  end

  def transition_allowed
    from = Status.find_by(id: status_id_was)
    return if from.nil? || status.nil? || from.allows_transition_to?(status)

    errors.add(:status, "can't change from #{from.name} to #{status.name}")
  end

  def sync_completed_at
    if status.kind_done?
      self.completed_at ||= Time.current
    else
      self.completed_at = nil
    end
  end

  def top_position = (user.tasks.kept.where.not(id: id).minimum(:position) || 1) - 1
end
