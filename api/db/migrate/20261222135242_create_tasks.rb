class CreateTasks < ActiveRecord::Migration[8.1]
  def change
    # Trigram indexes make `ILIKE '%term%'` search use an index.
    enable_extension "pg_trgm"

    create_table :tasks do |t|
      t.references :user, null: false, foreign_key: true, index: false
      t.string :title, null: false, limit: 200
      t.text :description
      t.integer :priority, null: false, default: 1
      t.date :due_on
      # Status is derived from this single column (null = pending), so there
      # is no boolean that could disagree with a timestamp.
      t.datetime :completed_at
      t.integer :position, null: false
      t.datetime :discarded_at # soft delete

      t.timestamps
    end

    # Every list query is "this user's kept tasks", filtered by status.
    add_index :tasks, [ :user_id, :completed_at ], where: "discarded_at IS NULL", name: "index_tasks_on_user_and_status_kept"
    add_index :tasks, [ :user_id, :position ], where: "discarded_at IS NULL", name: "index_tasks_on_user_and_position_kept"
    add_index :tasks, :discarded_at, where: "discarded_at IS NOT NULL"
    add_index :tasks, :title, using: :gin, opclass: :gin_trgm_ops
    add_index :tasks, :description, using: :gin, opclass: :gin_trgm_ops
  end
end
