# The checkbox is gone, and with it the default done status: the only
# default left is the open status new tasks start in, one per user.
class OnlyOpenStatusesAreDefault < ActiveRecord::Migration[8.1]
  def up
    execute 'UPDATE statuses SET "default" = false WHERE kind = 1 AND "default"'
    remove_index :statuses, name: "index_statuses_one_default_per_kind"
    add_index :statuses, :user_id, unique: true, where: '"default"', name: "index_statuses_one_default_per_user"
    add_check_constraint :statuses, 'NOT "default" OR kind = 0', name: "statuses_default_is_open"
  end

  def down
    remove_check_constraint :statuses, name: "statuses_default_is_open"
    remove_index :statuses, name: "index_statuses_one_default_per_user"
    add_index :statuses, [ :user_id, :kind ], unique: true, where: '"default"', name: "index_statuses_one_default_per_kind"
    # Each user's first done status becomes its done default again.
    execute <<~SQL
      UPDATE statuses SET "default" = true WHERE id IN (
        SELECT DISTINCT ON (user_id) id FROM statuses WHERE kind = 1 ORDER BY user_id, position, id
      )
    SQL
  end
end
