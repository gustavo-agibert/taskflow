# frozen_string_literal: true

module Types
  class StatusColorEnum < Types::BaseEnum
    graphql_name "StatusColor"
    description "The palette a status's colour comes from."

    Status::COLORS.each { |color| value color.upcase, value: color }
  end
end
