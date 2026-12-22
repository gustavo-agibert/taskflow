class AddSortModeToUsers < ActiveRecord::Migration[8.1]
  def change
    # How this user's task list is ordered (see User#sort_mode). 1 = newest.
    add_column :users, :sort_mode, :integer, null: false, default: 1
  end
end
