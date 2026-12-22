# frozen_string_literal: true

# Carries GraphQL subscriptions over Action Cable (Redis pub/sub), so an
# event from one browser tab or device reaches the user's others.
#
# Only subscription operations run here. Queries and mutations go through
# POST /graphql, where rate limits and the JSON-only CSRF guard apply; the
# socket must not be a way around them.
class GraphqlChannel < ApplicationCable::Channel
  def subscribed
    @subscription_ids = []
  end

  def execute(data)
    query = GraphQL::Query.new(
      TaskflowSchema,
      data["query"].to_s,
      variables: ensure_hash(data["variables"]),
      operation_name: data["operationName"],
      context: { current_user: current_user, channel: self }
    )

    unless query.selected_operation&.operation_type == "subscription"
      return transmit({ result: { errors: [ { message: "Only subscriptions are supported on this channel" } ] }, more: false })
    end

    result = query.result
    @subscription_ids << result.context[:subscription_id] if result.context[:subscription_id]
    transmit({ result: result.to_h, more: result.subscription? })
  end

  def unsubscribed
    @subscription_ids.each { TaskflowSchema.subscriptions.delete_subscription(_1) }
  end

  private

  def ensure_hash(variables)
    case variables
    when Hash then variables
    when String then variables.present? ? JSON.parse(variables) : {}
    else {}
    end
  rescue JSON::ParserError
    {}
  end
end
