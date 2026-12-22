class User < ApplicationRecord
  PASSWORD_LENGTH = (8..72) # bcrypt only reads the first 72 bytes

  has_secure_password
  has_many :sessions, dependent: :destroy

  normalizes :email_address, with: ->(email) { email.strip.downcase }

  validates :email_address, presence: true, uniqueness: true, length: { maximum: 254 },
                            format: { with: URI::MailTo::EMAIL_REGEXP, allow_blank: true }
  validates :password, length: { in: PASSWORD_LENGTH }, allow_nil: true
end
