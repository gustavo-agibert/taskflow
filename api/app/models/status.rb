# A step a task can be in, owned by one user (ADR 0008). Its kind says
# whether a task there counts as completed: tasks in a done status have
# completed_at set, are never overdue, and are what the board collapses.
#
# Invariants, kept by the status mutations (Mutations::StatusMutation) under
# a lock on the user:
# - exactly one default, an open status: where new tasks start;
# - at least one done status, so tasks can always be finished;
# - a task only moves along an allowed transition (StatusTransition).
class Status < ApplicationRecord
  COLORS = %w[slate gray red orange amber yellow green teal blue indigo violet pink].freeze

  DEFAULTS = [
    { name: "To do", kind: :open, color: "slate", default: true },
    { name: "In progress", kind: :open, color: "blue" },
    { name: "Done", kind: :done, color: "green" }
  ].freeze
  DEFAULT_TRANSITIONS = [
    [ "To do", "In progress" ], [ "In progress", "To do" ], [ "In progress", "Done" ],
    [ "To do", "Done" ], [ "Done", "To do" ]
  ].freeze

  belongs_to :user
  has_many :tasks, dependent: :restrict_with_exception
  has_many :outgoing_transitions, class_name: "StatusTransition", foreign_key: :from_status_id,
                                  inverse_of: :from_status, dependent: :delete_all
  has_many :next_statuses, through: :outgoing_transitions, source: :to_status

  enum :kind, { open: 0, done: 1 }, validate: true, prefix: true

  normalizes :name, with: ->(name) { name.squish }

  validates :name, presence: true, length: { maximum: 50 },
                   uniqueness: { scope: :user_id, case_sensitive: false }
  validates :color, inclusion: { in: COLORS }
  validate :within_limit, on: :create

  scope :ordered, -> { order(:position, :id) }

  # Every list, count and board column is per status: keep the number sane.
  MAX_PER_USER = 20

  # A status added later starts with the moves the default ones have, so
  # tasks can reach it and leave it straight away (the dialog can narrow
  # them):
  # - open: both ways with every other open status, and on to every done
  #   status (as In progress -> Done);
  # - done: in from every open status, and back to the default (where new
  #   tasks start, like Done -> To do).
  # Only at creation: a later kind change keeps whatever moves it has.
  # One insert; insert_all skips StatusTransition's validations, which hold
  # by construction (all the user's statuses, never itself, no duplicates).
  def connect_defaults!
    others = user.statuses.where.not(id: id)
    open_ids = others.kind_open.pluck(:id)
    pairs =
      if kind_open?
        open_ids.flat_map { [ [ _1, id ], [ id, _1 ] ] } + others.kind_done.pluck(:id).map { [ id, _1 ] }
      else
        open_ids.map { [ _1, id ] } + [ [ id, user.default_status.id ] ]
      end
    StatusTransition.insert_all(pairs.uniq.map { |from, to| { from_status_id: from, to_status_id: to } })
  end

  # Gives a new user the default statuses and transitions.
  def self.create_defaults_for!(user)
    by_name = DEFAULTS.each_with_index.to_h do |attributes, position|
      [ attributes[:name], user.statuses.create!(attributes.merge(position: position)) ]
    end
    DEFAULT_TRANSITIONS.each do |from, to|
      StatusTransition.create!(from_status: by_name.fetch(from), to_status: by_name.fetch(to))
    end
  end

  LAST_DONE = "Keep at least one done status, so tasks can be finished"

  def last_done? = kind_done? && user.statuses.kind_done.count == 1

  def allows_transition_to?(other)
    other == self || outgoing_transitions.exists?(to_status_id: other.id)
  end

  private

  # Count-then-insert: safe because status mutations hold the user lock
  # (StatusMutation#locked). Anything creating statuses outside it must
  # take that lock too.
  def within_limit
    return unless user && user.statuses.count >= MAX_PER_USER

    errors.add(:base, "You can have up to #{MAX_PER_USER} statuses")
  end
end
