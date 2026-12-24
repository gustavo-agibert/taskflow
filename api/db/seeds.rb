# Demo data: `bin/rails db:seed`. Idempotent, so it can run repeatedly.
# Sign in with demo@example.com / password123. In production only when
# SEED_DEMO is set (a public demo deploy), never by accident.
return if Rails.env.production? && ENV["SEED_DEMO"].blank?

demo = User.find_or_create_by!(email_address: "demo@example.com") do |user|
  user.password = user.password_confirmation = "password123"
end
# Reviewers should meet the welcome tour: it resets on every seed, and the
# Docker entrypoint seeds on every container start (SEED_DEMO), so on a
# free host that sleeps, every wake-up shows it again. Deliberate.
demo.update!(onboarded_at: nil)

if demo.tasks.none?
  today = Date.current
  done = demo.default_status(:done)
  [
    { title: "Plan the week", priority: :high, due_on: today },
    { title: "Renew passport", description: "Photos, form and fee", priority: :high, due_on: today - 3 },
    { title: "Read the GraphQL subscriptions guide", priority: :medium, due_on: today + 2 },
    { title: "Call the plumber", priority: :medium },
    { title: "Water the plants", priority: :low, due_on: today + 1, status: done, completed_at: 1.hour.ago },
    { title: "Back up laptop", priority: :low, status: done, completed_at: 1.day.ago }
  ].reverse_each { |attributes| demo.tasks.create!(attributes) }
end
