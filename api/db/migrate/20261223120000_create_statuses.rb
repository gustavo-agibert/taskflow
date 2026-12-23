# Custom statuses (ADR 0008). Each user owns a list of statuses, each of
# kind open or done, and the transitions allowed between them. Existing
# tasks move to the defaults: pending ones to "To do", completed ones to
# "Done". completed_at stays, now kept in step with the status's kind.
class CreateStatuses < ActiveRecord::Migration[8.1]
  def up
    create_table :statuses do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.string :name, null: false, limit: 50
      t.integer :kind, null: false, default: 0
      t.string :color, null: false, default: "slate", limit: 20
      t.integer :position, null: false
      t.boolean :default, null: false, default: false
      t.timestamps
    end
    add_index :statuses, [ :user_id, :position ]
    add_index :statuses, "user_id, lower(name)", unique: true, name: "index_statuses_on_user_and_name"
    # Exactly one default per kind is kept by the model; this makes two impossible.
    add_index :statuses, [ :user_id, :kind ], unique: true, where: '"default"', name: "index_statuses_one_default_per_kind"

    create_table :status_transitions do |t|
      t.references :from_status, null: false, foreign_key: { to_table: :statuses, on_delete: :cascade }, index: false
      t.references :to_status, null: false, foreign_key: { to_table: :statuses, on_delete: :cascade }
      t.timestamps
    end
    add_index :status_transitions, [ :from_status_id, :to_status_id ], unique: true
    add_check_constraint :status_transitions, "from_status_id <> to_status_id", name: "status_transitions_not_to_self"

    add_reference :tasks, :status, foreign_key: true

    execute <<~SQL
      INSERT INTO statuses (user_id, name, kind, color, position, "default", created_at, updated_at)
      SELECT users.id, d.name, d.kind, d.color, d.position, true, NOW(), NOW()
      FROM users CROSS JOIN (VALUES ('To do', 0, 'slate', 0), ('Done', 1, 'green', 2)) AS d(name, kind, color, position)
      UNION ALL
      SELECT users.id, 'In progress', 0, 'blue', 1, false, NOW(), NOW() FROM users;

      INSERT INTO status_transitions (from_status_id, to_status_id, created_at, updated_at)
      SELECT f.id, t.id, NOW(), NOW()
      FROM statuses f JOIN statuses t ON t.user_id = f.user_id
      JOIN (VALUES ('To do', 'In progress'), ('In progress', 'To do'), ('In progress', 'Done'),
                   ('To do', 'Done'), ('Done', 'To do')) AS e(from_name, to_name)
        ON e.from_name = f.name AND e.to_name = t.name;

      UPDATE tasks SET status_id = statuses.id FROM statuses
      WHERE statuses.user_id = tasks.user_id AND statuses."default"
        AND statuses.kind = CASE WHEN tasks.completed_at IS NULL THEN 0 ELSE 1 END;
    SQL

    change_column_null :tasks, :status_id, false
    # The status filter is "this user's kept tasks in one status".
    add_index :tasks, [ :user_id, :status_id ], where: "discarded_at IS NULL", name: "index_tasks_on_user_and_status_id_kept"
  end

  # Back to pending/completed: completed_at still says which a task was,
  # but every status, its name and its transitions are lost.
  def down
    remove_reference :tasks, :status, foreign_key: true
    drop_table :status_transitions
    drop_table :statuses
  end
end
