Rails.application.routes.draw do
  post "/graphql", to: "graphql#execute"

  # Test-only: lets Cypress start each spec from an empty database.
  post "/__e2e/reset", to: "e2e/resets#create" if Rails.env.e2e?
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # Defines the root path route ("/")
  # root "posts#index"
end
