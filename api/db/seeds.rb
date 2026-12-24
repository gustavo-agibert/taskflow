# Demo data: `bin/rails db:seed`. Idempotent, so it can run repeatedly.
# Sign in with demo@example.com / password123. In production only when
# SEED_DEMO is set (a public demo deploy), never by accident.
return if Rails.env.production? && ENV["SEED_DEMO"].blank?

demo = User.find_or_initialize_by(email_address: "demo@example.com")
# The demo account is shared (its password is public): every seed puts it
# back as it started, tour included. The Docker entrypoint seeds on every
# container start (SEED_DEMO), so on a free host that sleeps, every wake-up
# gives reviewers a clean demo and the welcome tour again. Deliberate.
# The published password is set every time too, so nobody who registered
# the address first (or changed the password) can keep the demo locked.
# Locking the user serializes this with task creates (Task locks it too),
# so a visitor adding a task mid-reset can't break it.
demo.transaction do
  demo.password = demo.password_confirmation = "password123"
  demo.save!
  demo.lock!
  demo.sessions.delete_all # visitors start over too
  demo.tasks.delete_all
  demo.statuses.destroy_all # transitions go with them
  Status.create_defaults_for!(demo)
  demo.update!(onboarded_at: nil, sort_mode: :newest)
end

if demo.tasks.none?
  today = Date.current
  done = demo.statuses.find_by!(name: "Done")
  [
    { title: "Plan the week", priority: :high, due_on: today },
    { title: "Renew passport", description: "Photos, form and fee", priority: :high, due_on: today - 3 },
    { title: "Read the GraphQL subscriptions guide", priority: :medium, due_on: today + 2 },
    { title: "Call the plumber", priority: :medium },
    { title: "Water the plants", priority: :low, due_on: today + 1, status: done, completed_at: 1.hour.ago },
    { title: "Back up laptop", priority: :low, status: done, completed_at: 1.day.ago }
  ].reverse_each { |attributes| demo.tasks.create!(attributes) }
end
