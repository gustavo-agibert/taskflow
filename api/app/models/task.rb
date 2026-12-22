class Task < ApplicationRecord
  include Discardable

  STATUSES = %w[all pending completed].freeze

  belongs_to :user

  enum :priority, { low: 0, medium: 1, high: 2 }, default: :medium, validate: true

  validates :title, presence: true, length: { maximum: 200 }
  validates :description, length: { maximum: 10_000 }

  normalizes :title, with: ->(title) { title.squish }

  # New tasks go to the top of the manual order.
  before_create { self.position ||= (user.tasks.minimum(:position) || 1) - 1 }

  scope :pending, -> { where(completed_at: nil) }
  scope :completed, -> { where.not(completed_at: nil) }

  scope :with_status, ->(status) {
    case status.to_s
    when "pending" then pending
    when "completed" then completed
    when "all" then all
    else raise ArgumentError, "Unknown status: #{status}"
    end
  }

  scope :search, ->(term) {
    next all if term.blank?

    pattern = "%#{sanitize_sql_like(term.strip)}%"
    where("tasks.title ILIKE :pattern OR tasks.description ILIKE :pattern", pattern: pattern)
  }

  # Every order ends with id so ties (and therefore pagination) are stable.
  ORDERS = {
    "manual" => { position: :asc, id: :asc },
    "newest" => { created_at: :desc, id: :desc },
    "due_date" => [ Arel.sql("tasks.due_on ASC NULLS LAST"), { priority: :desc, id: :asc } ],
    "priority" => [ { priority: :desc }, Arel.sql("tasks.due_on ASC NULLS LAST"), { id: :asc } ]
  }.freeze

  scope :ordered_by, ->(sort_mode) { order(*Array.wrap(ORDERS.fetch(sort_mode.to_s))) }

  def completed? = completed_at.present?

  def overdue? = !completed? && due_on.present? && due_on < Date.current

  # Idempotent: completing twice keeps the original completion time.
  def complete!
    update!(completed_at: Time.current) unless completed?
    self
  end

  def reopen!
    update!(completed_at: nil) if completed?
    self
  end
end
