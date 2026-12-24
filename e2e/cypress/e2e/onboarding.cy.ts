// The welcome tour: opens by itself on the first sign-in, only once, and
// comes back from the help button.
describe("onboarding tour", () => {
  it("shows on first sign-in, can be skipped, and reopens from help", () => {
    cy.signUpAndSignIn({ onboarded: false });
    cy.visit("/tasks");

    cy.findByRole("dialog", { name: "Welcome to TaskFlow" });
    cy.findByText("Step 1 of 6");
    cy.checkA11y();
    cy.findByRole("button", { name: "Next" }).should("have.focus").click();
    cy.findByRole("dialog", { name: "Make the workflow yours" });
    cy.findByRole("button", { name: "Skip" }).click();
    cy.findByRole("dialog").should("not.exist");
    cy.findByRole("button", { name: "Help and tour" }).should("have.focus");

    // Seen once is enough: a reload doesn't bring it back.
    cy.reload();
    cy.findByRole("heading", { name: "Tasks" });
    cy.findByRole("dialog").should("not.exist");

    cy.findByRole("button", { name: "Help and tour" }).click();
    cy.findByRole("dialog", { name: "Welcome to TaskFlow" });
    cy.get("body").type("{esc}");
    cy.findByRole("dialog").should("not.exist");
  });
});
