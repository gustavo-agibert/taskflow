// Query the page the way a user does (labels, roles, text) instead of CSS.
import "@testing-library/cypress/add-commands";
import type axe from "axe-core";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /**
       * Creates a fresh account and signs in through the API (no UI). The
       * welcome tour is marked as seen unless `onboarded: false`, so it
       * doesn't cover the page in specs about something else.
       */
      signUpAndSignIn(options?: { onboarded?: boolean }): Chainable<string>;
      /** Runs a GraphQL operation as the signed-in user, like another device would. */
      gql(query: string, variables?: Record<string, unknown>): Chainable<any>;
      /** Fails on any WCAG 2.1 A/AA violation axe finds on the page. */
      checkA11y(): Chainable<void>;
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

Cypress.Commands.add("signUpAndSignIn", ({ onboarded = true } = {}) => {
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
  if (onboarded)
    graphql("mutation { completeOnboarding { errors { message } } }", {})
      .its("data.completeOnboarding.errors")
      .should("be.empty");
  return cy.wrap(emailAddress);
});

Cypress.Commands.add(
  "gql",
  (query: string, variables: Record<string, unknown> = {}) =>
    graphql(query, variables),
);

// Every spec file starts from an empty database (test-only API route).
before(() => {
  cy.request(
    "POST",
    `${Cypress.expose<{ apiUrl: string }>().apiUrl}/__e2e/reset`,
  );
});

// axe-core run directly in the page (cypress-axe doesn't support Cypress 16
// yet). Violations are listed in the failure message, one per rule.
Cypress.Commands.add("checkA11y", () => {
  // The prebuilt browser bundle, injected as-is.
  cy.readFile("node_modules/axe-core/axe.min.js", { log: false }).then(
    (source: string) =>
      cy.window({ log: false }).then(async (win) => {
        if (!("axe" in win)) win.eval(source);
        const results = await (win as unknown as { axe: typeof axe }).axe.run(
          win.document,
          {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
            },
          },
        );
        const summary = results.violations.map(
          (v) =>
            `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(" ")).join("\n  ")}`,
        );
        expect(summary, "accessibility violations").to.deep.equal([]);
      }),
  );
});

export {};
