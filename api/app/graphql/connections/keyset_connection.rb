# frozen_string_literal: true

module Connections
  # Keyset ("seek") pagination for Tasks::Listing.
  #
  # graphql-ruby's default ActiveRecord connection uses offset cursors, which
  # break as soon as the list changes between pages: completing a task shifts
  # every later item, so the next page skips one; creating one shows a
  # duplicate. Here a cursor holds the sort values of the last task seen
  # (e.g. due date, priority, id), and the next page is "everything after
  # that row" in the same order: stable no matter what changed in between.
  #
  # Forward pagination only (first/after), which is all infinite scroll needs.
  class KeysetConnection < GraphQL::Pagination::Connection
    def nodes = page.first(limit)

    def has_next_page = page.size > limit

    # Keyset paging does not look backwards; "came from a cursor" is the
    # honest approximation Relay clients use for this flag.
    def has_previous_page = after.present?

    def cursor_for(task)
      encode(JSON.generate("s" => sort_mode, "v" => keys.map { |key| key.reader.call(task) }))
    end

    private

    def page
      @page ||= begin
        reject_backward_pagination!
        scope = items.relation.ordered_by(sort_mode)
        scope = scope.where(*after_condition) if after
        scope.limit(limit + 1).to_a # one extra row tells us if there is a next page
      end
    end

    def limit = first || max_page_size || 25

    def sort_mode = items.sort_mode.to_s

    def keys = Task::SORT_KEYS.fetch(sort_mode)

    # k1 >= v1 AND ((k1 > v1) OR (k1 = v1 AND k2 > v2) OR ...), with each
    # key's direction. Written out instead of a row comparison because
    # directions are mixed. The leading k1 bound is redundant logically, but
    # it is what lets Postgres start the index scan at the cursor (a range
    # seek) instead of reading every earlier row and filtering them out.
    def after_condition
      values = after_values
      clauses = []
      binds = []

      keys.each_with_index do |key, i|
        equal = keys.first(i).map { |prev| "#{prev.sql} = ?" }
        clauses << "(#{(equal + [ "#{key.sql} #{key.direction == :asc ? ">" : "<"} ?" ]).join(" AND ")})"
        binds.concat(values.first(i + 1))
      end

      first = keys.first
      bound = "#{first.sql} #{first.direction == :asc ? ">=" : "<="} ?"
      [ "#{bound} AND (#{clauses.join(" OR ")})", values.first, *binds ]
    end

    def after_values
      payload = parse_cursor
      raise GraphQL::ExecutionError, "Cursor belongs to a different sort order" unless payload["s"] == sort_mode

      raw = payload["v"]
      invalid_cursor! unless raw.is_a?(Array) && raw.size == keys.size

      keys.zip(raw).map { |key, value| key.caster.call(value) }
    rescue ArgumentError, TypeError, NoMethodError, Date::Error
      invalid_cursor!
    end

    def parse_cursor
      payload = JSON.parse(decode(after))
      payload.is_a?(Hash) ? payload : invalid_cursor!
    rescue GraphQL::ExecutionError, JSON::ParserError # decode raises on non-base64 input
      invalid_cursor!
    end

    def invalid_cursor! = raise(GraphQL::ExecutionError, "Invalid cursor")

    def reject_backward_pagination!
      return unless last || before

      raise GraphQL::ExecutionError, "Only forward pagination (first/after) is supported"
    end
  end
end
