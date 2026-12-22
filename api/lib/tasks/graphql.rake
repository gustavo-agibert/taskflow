namespace :graphql do
  namespace :schema do
    desc "Write the GraphQL schema to schema.graphql (consumed by web codegen)"
    task dump: :environment do
      Rails.root.join("schema.graphql").write(TaskflowSchema.to_definition)
      puts "Wrote schema.graphql"
    end
  end
end
