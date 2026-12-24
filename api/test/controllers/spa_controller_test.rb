require "test_helper"

class SpaControllerTest < ActionDispatch::IntegrationTest
  teardown { SpaController.index = Rails.root.join("spa/index.html") }

  test "page routes get the React app, uncached, when the image has it" do
    Dir.mktmpdir do |dir|
      SpaController.index = Pathname(dir).join("index.html")
      SpaController.index.write("<!doctype html><div id=root></div>")

      [ "/", "/tasks", "/sign-in" ].each do |path|
        get path, headers: { "Accept" => "text/html" }
        assert_response :success, path
        assert_includes response.body, "id=root"
        assert_equal "no-cache", response.headers["Cache-Control"]
        csp = response.headers["Content-Security-Policy"]
        assert_includes csp, "script-src 'self'"
        assert_includes csp, "frame-ancestors 'none'"
        assert_includes csp, "connect-src 'self' ws://www.example.com"
        assert_includes csp, "https://*.ingest.sentry.io"
      end
    end
  end

  test "a self-hosted Sentry DSN's host is allowed to receive reports" do
    Dir.mktmpdir do |dir|
      SpaController.index = Pathname(dir).join("index.html")
      SpaController.index.write("<!doctype html>")
      with_env("SENTRY_DSN" => "https://key@sentry.internal.test:9000/3") do
        get "/tasks", headers: { "Accept" => "text/html" }
      end
      assert_includes response.headers["Content-Security-Policy"], "https://sentry.internal.test:9000"
    end
  end

  test "without a built page (development), it's a 404" do
    SpaController.index = Pathname("/nonexistent/index.html")
    get "/tasks", headers: { "Accept" => "text/html" }
    assert_response :not_found
  end

  test "the health check isn't swallowed by the page route" do
    get "/up", headers: { "Accept" => "text/html" }
    assert_response :success
    assert_not_includes response.body, "id=root"
  end

  private

  def with_env(vars)
    old = vars.keys.index_with { ENV[_1] }
    vars.each { ENV[_1] = _2 }
    yield
  ensure
    old.each { ENV[_1] = _2 }
  end
end
