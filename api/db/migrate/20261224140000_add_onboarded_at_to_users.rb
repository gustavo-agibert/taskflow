class AddOnboardedAtToUsers < ActiveRecord::Migration[8.1]
  # The demo account keeps the welcome tour, so reviewers see it.
  DEMO_EMAIL = "demo@example.com"

  def up
    # When the user first saw the welcome tour; null = show it on next sign-in.
    add_column :users, :onboarded_at, :datetime

    # People who already use the app know it: don't surprise them with a tour.
    execute <<~SQL
      UPDATE users SET onboarded_at = CURRENT_TIMESTAMP
      WHERE email_address <> #{connection.quote(DEMO_EMAIL)}
    SQL
  end

  def down
    remove_column :users, :onboarded_at
  end
end
