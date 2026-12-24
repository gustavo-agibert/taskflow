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

ActiveRecord::Schema[8.1].define(version: 2026_12_24_150000) do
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

  create_table "status_transitions", force: :cascade do |t|
    t.bigint "from_status_id", null: false
    t.bigint "to_status_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["from_status_id", "to_status_id"], name: "index_status_transitions_on_from_status_id_and_to_status_id", unique: true
    t.index ["to_status_id"], name: "index_status_transitions_on_to_status_id"
    t.check_constraint "from_status_id <> to_status_id", name: "status_transitions_not_to_self"
  end

  create_table "statuses", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", limit: 50, null: false
    t.integer "kind", default: 0, null: false
    t.string "color", limit: 20, default: "slate", null: false
    t.integer "position", null: false
    t.boolean "default", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "user_id, lower((name)::text)", name: "index_statuses_on_user_and_name", unique: true
    t.index ["user_id", "position"], name: "index_statuses_on_user_id_and_position"
    t.index ["user_id"], name: "index_statuses_one_default_per_user", unique: true, where: "\"default\""
    t.check_constraint "NOT \"default\" OR kind = 0", name: "statuses_default_is_open"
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
    t.bigint "status_id", null: false
    t.index "user_id, COALESCE(due_on, '9999-12-31'::date), priority DESC, id", name: "index_tasks_on_user_due_kept", where: "(discarded_at IS NULL)"
    t.index "user_id, priority DESC, COALESCE(due_on, '9999-12-31'::date), id", name: "index_tasks_on_user_priority_kept", where: "(discarded_at IS NULL)"
    t.index ["description"], name: "index_tasks_on_description", opclass: :gin_trgm_ops, using: :gin
    t.index ["discarded_at"], name: "index_tasks_on_discarded_at", where: "(discarded_at IS NOT NULL)"
    t.index ["status_id"], name: "index_tasks_on_status_id"
    t.index ["title"], name: "index_tasks_on_title", opclass: :gin_trgm_ops, using: :gin
    t.index ["user_id", "created_at", "id"], name: "index_tasks_on_user_newest_kept", order: { created_at: :desc, id: :desc }, where: "(discarded_at IS NULL)"
    t.index ["user_id", "position"], name: "index_tasks_on_user_and_position_kept", where: "(discarded_at IS NULL)"
    t.index ["user_id", "status_id"], name: "index_tasks_on_user_and_status_id_kept", where: "(discarded_at IS NULL)"
  end

  create_table "users", force: :cascade do |t|
    t.string "email_address", null: false
    t.string "password_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "sort_mode", default: 1, null: false
    t.datetime "onboarded_at"
    t.index ["email_address"], name: "index_users_on_email_address", unique: true
  end

  add_foreign_key "sessions", "users"
  add_foreign_key "status_transitions", "statuses", column: "from_status_id", on_delete: :cascade
  add_foreign_key "status_transitions", "statuses", column: "to_status_id", on_delete: :cascade
  add_foreign_key "statuses", "users", on_delete: :cascade
  add_foreign_key "tasks", "statuses"
  add_foreign_key "tasks", "users"
end
