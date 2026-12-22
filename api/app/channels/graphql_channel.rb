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
  # If Redis never confirms a stream, reply anyway rather than leave the
  # client "connecting" for good: a small gap beats no subscription.
  REPLY_TIMEOUT = 5 # seconds

  def subscribed
    @subscription_ids = []
    @fingerprints = Set.new
    @pending_replies = []
    @streams_requested = 0
    @streams_confirmed = 0
    @subscribe_confirmed = false
    @closed = false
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

    streams_before = streams.size
    result = query.result
    @subscription_ids << result.context[:subscription_id] if result.context[:subscription_id]
    # `ack` tells the client this is the subscribe reply, not an event.
    reply = { result: result.to_h, more: result.subscription?, ack: result.subscription? }
    reply_when_streaming(reply, streams.size - streams_before)
  rescue RateLimiter::Exceeded
    refuse("Too many requests", code: "RATE_LIMITED")
  end

  def unsubscribed
    timers = stream_lock.synchronize do
      @closed = true
      @pending_replies.slice!(0..).map { _1[:timer] }
    end
    timers.each { _1&.cancel }

    # Keep going past a failure: one bad delete must not leak the rest.
    @subscription_ids.each do |id|
      TaskflowSchema.subscriptions.delete_subscription(id)
    rescue StandardError => e
      Rails.logger.warn("[GraphqlChannel] could not delete subscription #{id}: #{e.class}: #{e.message}")
    end
  end

  private

  # The client takes the reply as "events flow from now on". stream_from
  # only *starts* the Redis SUBSCRIBE (on Action Cable's event loop), so a
  # reply sent right away would open a gap where events are lost. Rails
  # waits for the same thing before confirming a channel; this extends it to
  # the reply, with running totals: each reply waits until as many streams
  # are confirmed as had been requested when it was made. That holds for a
  # reply that adds no stream too: it waits behind earlier ones.
  def reply_when_streaming(reply, new_streams)
    entry = stream_lock.synchronize do
      @streams_requested += new_streams
      # Confirmations may already be in (they run on another thread).
      next if @streams_confirmed >= @streams_requested

      { reply: reply, needed: @streams_requested }.tap { @pending_replies << _1 }
    end
    return transmit(reply) unless entry

    entry[:timer] = Concurrent::ScheduledTask.execute(REPLY_TIMEOUT) { reply_overdue(entry) }
  end

  def reply_overdue(entry)
    due = stream_lock.synchronize { !@closed && @pending_replies.delete(entry) }
    return unless due

    Rails.logger.warn("[GraphqlChannel] streams not confirmed after #{REPLY_TIMEOUT}s; replying anyway")
    transmit(entry[:reply])
  end

  # Called by Action Cable once when the channel subscribes, then once per
  # stream when Redis confirms it. Only the latter count. Counting calls,
  # not comparing with `streams`, keeps a confirmation that lands after its
  # stream was stopped.
  def ensure_confirmation_sent
    super
    ready = stream_lock.synchronize do
      unless @subscribe_confirmed
        @subscribe_confirmed = true
        next []
      end
      @streams_confirmed += 1
      next [] if @closed

      done, @pending_replies = @pending_replies.partition { _1[:needed] <= @streams_confirmed }
      done
    end
    ready.each do |entry|
      entry[:timer]&.cancel
      transmit(entry[:reply])
    end
  end

  def stream_lock = (@stream_lock ||= Mutex.new)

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
