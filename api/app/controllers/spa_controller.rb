# Serves the React app's index.html for page routes (/tasks, /sign-in, ...)
# so client-side routing works on reload and deep links. Only in the Docker
# image, which puts the built page at spa/index.html; in development Vite
# serves the page instead, and this answers 404.
class SpaController < ActionController::API
  class_attribute :index, default: Rails.root.join("spa/index.html")

  def show
    return head :not_found unless index.exist?

    # Always revalidated: a deploy must reach open tabs on their next load.
    # The hashed assets it points at are the ones cached for a year.
    response.headers["Cache-Control"] = "no-cache"
    send_file index, type: "text/html", disposition: "inline"
  end
end
