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
    def after_id = object[:after] && TaskflowSchema.id_from_object(object[:after], Types::TaskType, context)
  end
end
