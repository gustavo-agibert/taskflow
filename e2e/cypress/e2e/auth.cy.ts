// Full account flow against the real API (RAILS_ENV=e2e): sign up, sign in,
// reload (session cookie survives), sign out.
describe("authentication", () => {
  const password = "s3cret-pass";
  // Unique per run, so reruns never collide (and per-email rate limits
  // never carry over between runs).
  const uniqueEmail = () =>
    `user-${Date.now()}-${Cypress._.random(1e6)}@example.com`;

  it("signs up, then signs in, keeps the session on reload, and signs out", () => {
    const email = uniqueEmail();

    cy.visit("/tasks");
    cy.location("pathname").should("eq", "/sign-in");

    cy.findByRole("link", { name: "Create an account" }).click();
    cy.findByLabelText("Email address").type(email);
    cy.findByLabelText("Password").type(password);
    cy.findByLabelText("Confirm password").type(password);
    cy.findByRole("button", { name: "Create account" }).click();

    cy.location("pathname").should("eq", "/sign-in");
    cy.findByText("Account created. Please sign in.");
    cy.findByLabelText("Email address").should("have.value", email);
    cy.findByLabelText("Password").type(`${password}{enter}`);

    cy.location("pathname").should("eq", "/tasks");
    cy.findByText(email);
    // A first sign-in opens the welcome tour (see onboarding.cy.ts).
    cy.findByRole("dialog", { name: "Welcome to TaskFlow" });
    cy.findByRole("button", { name: "Skip" }).click();
    cy.findByRole("dialog").should("not.exist");

    cy.reload();
    cy.findByText(email);

    cy.findByRole("button", { name: "Sign out" }).click();
    cy.location("pathname").should("eq", "/sign-in");
    cy.visit("/tasks");
    cy.location("pathname").should("eq", "/sign-in");
  });

  it("shows a generic error for a wrong password", () => {
    cy.visit("/sign-in");
    cy.findByLabelText("Email address").type(uniqueEmail());
    cy.findByLabelText("Password").type("wrong-pass{enter}");

    cy.findByRole("alert").should(
      "contain",
      "Invalid email address or password",
    );
  });
});
