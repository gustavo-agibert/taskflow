# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_22_135242) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pg_trgm"

  create_table "sessions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "ip_address"
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id"], name: "index_sessions_on_user_id"
  end

  create_table "tasks", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", limit: 200, null: false
    t.text "description"
    t.integer "priority", default: 1, null: false
    t.date "due_on"
    t.datetime "completed_at"
    t.integer "position", null: false
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["description"], name: "index_tasks_on_description", opclass: :gin_trgm_ops, using: :gin
    t.index ["discarded_at"], name: "index_tasks_on_discarded_at", where: "(discarded_at IS NOT NULL)"
    t.index ["title"], name: "index_tasks_on_title", opclass: :gin_trgm_ops, using: :gin
    t.index ["user_id", "completed_at"], name: "index_tasks_on_user_and_status_kept", where: "(discarded_at IS NULL)"
    t.index ["user_id", "position"], name: "index_tasks_on_user_and_position_kept", where: "(discarded_at IS NULL)"
  end

  create_table "users", force: :cascade do |t|
    t.string "email_address", null: false
    t.string "password_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "sort_mode", default: 1, null: false
    t.index ["email_address"], name: "index_users_on_email_address", unique: true
  end

  add_foreign_key "sessions", "users"
  add_foreign_key "tasks", "users"
end
