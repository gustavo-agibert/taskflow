# frozen_string_literal: true

module Sources
  # Where each status may move to, for many statuses in two queries, so a
  # page of tasks asking for `status { nextStatuses }` costs the same as one.
  class NextStatuses < GraphQL::Dataloader::Source
    def fetch(status_ids)
      by_from = StatusTransition.where(from_status_id: status_ids).includes(:to_status).group_by(&:from_status_id)
      status_ids.map do |id|
        (by_from[id] || []).map(&:to_status).sort_by { [ _1.position, _1.id ] }
      end
    end
  end
end
