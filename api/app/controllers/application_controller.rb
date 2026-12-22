class ApplicationController < ActionController::API
  # API mode leaves cookies out; sessions are cookie-based (see SessionCookie).
  include ActionController::Cookies
end
