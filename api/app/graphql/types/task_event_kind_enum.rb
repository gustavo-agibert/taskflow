# frozen_string_literal: true

module Types
  class TaskEventKindEnum < Types::BaseEnum
    graphql_name "TaskEventKind"
    description "What happened to a task. Each maps to one cache rule on the client."

    value "CREATED"
    value "UPDATED", "Title, description, priority or due date changed."
    value "COMPLETED"
    value "REOPENED"
    value "DELETED"
    value "RESTORED"
    value "MOVED", "Reordered in the manual order; see afterId."
  end
end
