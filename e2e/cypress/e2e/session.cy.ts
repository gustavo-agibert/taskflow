// The session ending somewhere else closes this tab's live connection and
// sends it to sign in, without a reload.
describe("session", () => {
  it("returns to sign-in when the session is ended elsewhere", () => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
    // Subscribed: changes made from now on reach this tab.
    cy.get("[data-test=live-status]").should(
      "have.attr",
      "data-status",
      "live",
    );

    // Same cookie, so the same session: as if signed out in another tab.
    cy.gql("mutation { signOut { success } }")
      .its("data.signOut.success")
      .should("eq", true);

    cy.location("pathname").should("eq", "/sign-in");
    cy.visit("/tasks");
    cy.location("pathname").should("eq", "/sign-in");
  });
});
