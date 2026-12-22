# frozen_string_literal: true

# Single entry point for every GraphQL operation.
class GraphqlController < ApplicationController
  # Malformed requests get a GraphQL-shaped 400 instead of an HTML 500.
  rescue_from JSON::ParserError, ArgumentError do |error|
    render json: { errors: [ { message: "Bad request: #{error.message}" } ] }, status: :bad_request
  end

  def execute
    result = TaskflowSchema.execute(
      params[:query],
      variables: prepare_variables(params[:variables]),
      operation_name: params[:operationName],
      context: {}
    )
    render json: result
  end

  private

  # Variables may arrive as a JSON string (form posts) or a hash (JSON body).
  def prepare_variables(variables)
    case variables
    when String then variables.present? ? JSON.parse(variables) : {}
    when ActionController::Parameters then variables.to_unsafe_hash # validated by the schema
    when nil then {}
    else raise ArgumentError, "Unexpected variables: #{variables.inspect}"
    end
  end
end
