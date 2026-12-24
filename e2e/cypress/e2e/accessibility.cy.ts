// Automated WCAG 2.1 AA checks (axe) on every screen, in both themes. Axe
// can't judge everything (e.g. whether focus order makes sense), so the
// other specs also drive the app by keyboard and by accessible names.
describe("accessibility", () => {
  it("sign-in and sign-up pages", () => {
    cy.visit("/sign-in");
    cy.findByRole("heading", { level: 1 });
    cy.checkA11y();
    cy.visit("/sign-up");
    cy.findByRole("heading", { level: 1 });
    cy.checkA11y();
  });

  for (const theme of ["light", "dark"]) {
    it(`task page in the ${theme} theme, empty and with tasks`, () => {
      cy.signUpAndSignIn();
      cy.visit("/tasks", {
        onBeforeLoad: (win) => win.localStorage.setItem("theme", theme),
      });
      cy.findByText("No tasks yet");
      cy.checkA11y();

      cy.findByRole("textbox", { name: "New task title" }).type(
        "Buy milk{enter}",
      );
      cy.findByRole("textbox", { name: "New task title" }).type(
        "Write report{enter}",
      );
      // New tasks can't be moved until the server has saved them.
      cy.get("[data-test=task][aria-busy]").should("not.exist");
      cy.findByRole("button", {
        name: 'Status of "Buy milk": To do. Change status',
      }).click();
      cy.findByRole("menuitem", { name: "Done" }).click();
      cy.findByRole("button", {
        name: 'Status of "Buy milk": Done. Change status',
      });
      cy.checkA11y();

      cy.findByRole("button", { name: 'Edit "Write report"' }).click();
      cy.findByLabelText("Title");
      cy.checkA11y();
    });
  }
});
