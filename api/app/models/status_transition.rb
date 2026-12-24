# An allowed move between two of a user's statuses, one way.
# Note: SetStatusTransitions (and CreateStatus) write these with insert_all,
# which skips validations and callbacks; keep their rules enforceable there
# (and in the DB), not only here.
class StatusTransition < ApplicationRecord
  belongs_to :from_status, class_name: "Status", inverse_of: :outgoing_transitions
  belongs_to :to_status, class_name: "Status"

  validates :to_status_id, uniqueness: { scope: :from_status_id }
  validate :between_two_statuses_of_one_user

  private

  def between_two_statuses_of_one_user
    return unless from_status && to_status

    errors.add(:to_status, "must be a different status") if from_status_id == to_status_id
    errors.add(:to_status, "is not found") if from_status.user_id != to_status.user_id
  end
end
