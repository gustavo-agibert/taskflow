require "test_helper"

class SentryPrivacyTest < ActiveSupport::TestCase
  Request = Struct.new(:data, :cookies, :query_string, :headers, keyword_init: true)
  Event = Struct.new(:request, :extra, keyword_init: true)

  test "reports keep no request body, variables, cookies or identifying headers" do
    event = Event.new(
      request: Request.new(
        data: { "query" => "mutation", "variables" => { "title" => "Call my doctor", "password" => "pw" } },
        cookies: { "session_id" => "abc" },
        query_string: "q=doctor",
        headers: { "Cookie" => "session_id=abc", "User-Agent" => "Firefox", "X-Forwarded-For" => "1.2.3.4" }
      ),
      extra: { variables: { title: "Call my doctor" }, operation: "UpdateTask" }
    )

    SentryPrivacy.scrub_event(event)

    assert_nil event.request.data
    assert_nil event.request.cookies
    assert_nil event.request.query_string
    assert_equal({ "User-Agent" => "Firefox" }, event.request.headers)
    assert_equal({ operation: "UpdateTask" }, event.extra)
  end

  test "breadcrumbs lose their params" do
    crumb = Sentry::Breadcrumb.new(category: "process_action.action_controller",
                                   data: { params: { "variables" => { "title" => "secret" } }, status: 200 })

    SentryPrivacy.scrub_breadcrumb(crumb)

    assert_equal({ status: 200 }, crumb.data)
  end

  test "copes with reports that have no request" do
    assert SentryPrivacy.scrub_event(Event.new(request: nil, extra: nil))
  end
end
