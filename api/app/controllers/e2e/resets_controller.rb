# Wipes the database between Cypress spec files, so every run starts from
# the same empty state no matter what earlier runs left behind.
#
# Exists only in RAILS_ENV=e2e: the route is drawn there alone (see
# config/routes.rb), this check refuses it anywhere else and from any
# machine but this one, and e2e.rb refuses to boot on a deployed host.
module E2e
  class ResetsController < ApplicationController
    TABLES = %w[tasks status_transitions statuses sessions users].freeze

    def create
      return head(:not_found) unless Rails.env.e2e? && request.local?

      ActiveRecord::Base.connection.truncate_tables(*TABLES)
      Rails.cache.clear # rate-limit counters too
      head :no_content
    end
  end
end
