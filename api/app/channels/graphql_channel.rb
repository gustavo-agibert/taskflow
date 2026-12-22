# frozen_string_literal: true

# Carries GraphQL subscriptions over Action Cable (Redis pub/sub), so an
# event from one browser tab or device reaches the user's others.
#
# Only subscription operations run here. Queries and mutations go through
# POST /graphql, where rate limits and the JSON-only CSRF guard apply; the
# socket must not be a way around them either, so it has limits of its own:
# every subscription costs one query run per event the user causes.
class GraphqlChannel < ApplicationCable::Channel
  # The app opens one channel with one subscription; these leave room for a
  # few tabs' worth of reconnects and nothing more.
  MAX_CHANNELS_PER_CONNECTION = 5
  MAX_SUBSCRIPTIONS_PER_CHANNEL = 3
  EXECUTES_PER_MINUTE = 30

  def subscribed
    @subscription_ids = []
    @fingerprints = Set.new
    reject if connection.subscriptions.identifiers.size > MAX_CHANNELS_PER_CONNECTION
  end

  def execute(data)
    RateLimiter.hit!("cable:#{current_user.id}", limit: EXECUTES_PER_MINUTE, period: 1.minute)
    return refuse("Too many subscriptions on this channel") if @subscription_ids.size >= MAX_SUBSCRIPTIONS_PER_CHANNEL

    variables = parse_variables(data["variables"])
    return refuse("Variables must be a JSON object") unless variables

    query = GraphQL::Query.new(
      TaskflowSchema,
      data["query"].to_s,
      variables: variables,
      operation_name: data["operationName"],
      context: { current_user: current_user, channel: self }
    )
    return refuse("Only subscriptions are supported on this channel") unless query.selected_operation&.operation_type == "subscription"

    # The same subscription twice would only double the work per event.
    fingerprint = [ data["query"].to_s, data["operationName"], variables ].hash
    return refuse("Already subscribed") unless @fingerprints.add?(fingerprint)

    result = query.result
    @subscription_ids << result.context[:subscription_id] if result.context[:subscription_id]
    transmit({ result: result.to_h, more: result.subscription? })
  rescue RateLimiter::Exceeded
    refuse("Too many requests", code: "RATE_LIMITED")
  end

  def unsubscribed
    # Keep going past a failure: one bad delete must not leak the rest.
    @subscription_ids.each do |id|
      TaskflowSchema.subscriptions.delete_subscription(id)
    rescue StandardError => e
      Rails.logger.warn("[GraphqlChannel] could not delete subscription #{id}: #{e.class}: #{e.message}")
    end
  end

  private

  def refuse(message, code: "BAD_REQUEST")
    transmit({ result: { errors: [ { message: message, extensions: { code: code } } ] }, more: false })
  end

  # nil when malformed, so the client hears about it instead of silently
  # subscribing with no variables.
  def parse_variables(variables)
    case variables
    when nil then {}
    when Hash then variables
    when String
      return {} if variables.blank?

      parsed = JSON.parse(variables)
      parsed if parsed.is_a?(Hash)
    end
  rescue JSON::ParserError
    nil
  end
end
