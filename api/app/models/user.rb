class User < ApplicationRecord
  PASSWORD_LENGTH = (8..72)
  BCRYPT_MAX_BYTES = 72 # bcrypt silently ignores anything past 72 bytes

  has_secure_password
  has_many :sessions, dependent: :destroy
  has_many :tasks, dependent: :delete_all # no task callbacks to run; one DELETE
  # After tasks, which reference them; their transitions go by ON DELETE CASCADE.
  has_many :statuses, -> { ordered }, dependent: :delete_all, inverse_of: :user

  after_create { Status.create_defaults_for!(self) }

  # The user's preferred task order; "manual" enables drag-and-drop.
  enum :sort_mode, { manual: 0, newest: 1, due_date: 2, priority: 3 }, default: :newest,
                   validate: true, prefix: :sorted_by

  normalizes :email_address, with: ->(email) { email.strip.downcase }

  validates :email_address, presence: true, uniqueness: true, length: { maximum: 254 },
                            format: { with: URI::MailTo::EMAIL_REGEXP, allow_blank: true }
  validates :password, length: { in: PASSWORD_LENGTH }, allow_nil: true
  validate :password_fits_bcrypt
  validate :password_not_common

  # The open status new tasks start in (exactly one per user).
  def default_status = statuses.find_by!(default: true)

  COMMON_PASSWORDS = Rails.root.join("config/common_passwords.txt").readlines(chomp: true)
                          .reject { _1.blank? || _1.start_with?("#") }.map(&:downcase).to_set.freeze
  # The public demo account's password is published on purpose. Only that
  # exact pair is exempt: anyone else picking it, or the demo with another
  # common password, is refused as usual.
  PUBLIC_DEMO = "demo@example.com"
  PUBLIC_DEMO_PASSWORD = "password123"

  private

  def password_not_common
    return if password.nil? || (email_address == PUBLIC_DEMO && password == PUBLIC_DEMO_PASSWORD)
    return unless COMMON_PASSWORDS.include?(password.downcase)

    errors.add(:password, "is too common. Choose one that's harder to guess")
  end

  # Multibyte characters can push a 72-character password past 72 bytes.
  def password_fits_bcrypt
    return if password.nil? || password.bytesize <= BCRYPT_MAX_BYTES

    errors.add(:password, "is too long (maximum is #{BCRYPT_MAX_BYTES} bytes)")
  end
end
