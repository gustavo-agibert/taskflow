# frozen_string_literal: true

module Types
  class TaskEventType < Types::BaseObject
    graphql_name "TaskEvent"
    description "A change to one of the signed-in user's tasks, made in any tab or device."

    field :kind, Types::TaskEventKindEnum, null: false
    field :task, Types::TaskType, null: false, description: "The task as it is now (deleted tasks included)."
    field :after_id, ID, null: true, description: "MOVED only: the task it now follows; null for the top."

    def kind = object[:kind].to_s.upcase
    def task = object[:task]
    field :origin, String, null: true,
      description: "The browser tab that made the change (its X-Client-Id), so that tab can skip its own echo."

    def after_id = object[:after_id]
    def origin = object[:origin]
  end
end
