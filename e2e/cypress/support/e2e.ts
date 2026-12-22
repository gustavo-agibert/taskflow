// Query the page the way a user does (labels, roles, text) instead of CSS.
import "@testing-library/cypress/add-commands";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** Creates a fresh account and signs in through the API (no UI). */
      signUpAndSignIn(): Chainable<string>;
      /** Runs a GraphQL operation as the signed-in user, like another device would. */
      gql(query: string, variables?: Record<string, unknown>): Chainable<any>;
    }
  }
}

const graphql = (query: string, variables: Record<string, unknown>) =>
  cy
    .request({
      method: "POST",
      url: "/graphql",
      headers: { "Content-Type": "application/json" },
      body: { query, variables },
    })
    .its("body");

Cypress.Commands.add("signUpAndSignIn", () => {
  const emailAddress = `user-${Date.now()}-${Cypress._.random(1e6)}@example.com`;
  const password = "s3cret-pass";
  // The UI sign-up/sign-in flow has its own spec (auth.cy.ts); other specs
  // start signed in so they only exercise what they are about.
  graphql(
    "mutation($e: String!, $p: String!) { signUp(emailAddress: $e, password: $p, passwordConfirmation: $p) { errors { message } } }",
    { e: emailAddress, p: password },
  )
    .its("data.signUp.errors")
    .should("be.empty");
  graphql(
    "mutation($e: String!, $p: String!) { signIn(emailAddress: $e, password: $p) { errors { message } } }",
    {
      e: emailAddress,
      p: password,
    },
  )
    .its("data.signIn.errors")
    .should("be.empty");
  return cy.wrap(emailAddress);
});

Cypress.Commands.add(
  "gql",
  (query: string, variables: Record<string, unknown> = {}) =>
    graphql(query, variables),
);

export {};
