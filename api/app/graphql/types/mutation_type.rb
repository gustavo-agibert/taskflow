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

    field :update_preferences, mutation: Mutations::UpdatePreferences
  end
end
