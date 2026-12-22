module Tasks
  # What the `tasks` field returns: the filtered relation plus the sort mode,
  # which Connections::KeysetConnection needs to build and read cursors.
  Listing = Data.define(:relation, :sort_mode)
end
