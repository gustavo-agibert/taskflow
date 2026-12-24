# frozen_string_literal: true

module Types
  class MutationType < Types::BaseObject
    field :sign_up, mutation: Mutations::SignUp
    field :sign_in, mutation: Mutations::SignIn
    field :sign_out, mutation: Mutations::SignOut

    field :create_task, mutation: Mutations::CreateTask
    field :update_task, mutation: Mutations::UpdateTask
    field :complete_task, mutation: Mutations::CompleteTask
    field :reopen_task, mutation: Mutations::ReopenTask
    field :delete_task, mutation: Mutations::DeleteTask
    field :restore_task, mutation: Mutations::RestoreTask
    field :move_task, mutation: Mutations::MoveTask
    field :change_task_status, mutation: Mutations::ChangeTaskStatus

    field :create_status, mutation: Mutations::CreateStatus
    field :update_status, mutation: Mutations::UpdateStatus
    field :reorder_statuses, mutation: Mutations::ReorderStatuses
    field :delete_status, mutation: Mutations::DeleteStatus
    field :set_status_transitions, mutation: Mutations::SetStatusTransitions

    field :update_preferences, mutation: Mutations::UpdatePreferences
    field :complete_onboarding, mutation: Mutations::CompleteOnboarding
  end
end
