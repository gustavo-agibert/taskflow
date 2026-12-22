# Soft delete: rows get a discarded_at timestamp instead of being deleted,
# which is what makes "Undo" possible. Hand-rolled instead of a gem because
# it is a dozen lines and keeps the behavior explicit.
module Discardable
  extend ActiveSupport::Concern

  included do
    scope :kept, -> { where(discarded_at: nil) }
    scope :discarded, -> { where.not(discarded_at: nil) }
  end

  def discarded? = discarded_at.present?

  def discard!
    update!(discarded_at: Time.current) unless discarded?
    self
  end

  def undiscard!
    update!(discarded_at: nil) if discarded?
    self
  end
end
