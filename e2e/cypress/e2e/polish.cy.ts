// Keyboard shortcuts and the theme, in a real browser.
describe("polish", () => {
  beforeEach(() => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
  });

  it("drives the page from the keyboard", () => {
    cy.get("body").type("n");
    cy.focused().should("have.attr", "aria-label", "New task title");
    cy.focused().type("Keyboard task{enter}");
    cy.findByRole("list", { name: "Tasks" }).within(() =>
      cy.findByText("Keyboard task"),
    );

    cy.focused().blur();
    cy.findByRole("link", { name: /To do/ }); // statuses loaded
    cy.get("body").type("2");
    cy.location("search").should("match", /^\?status=/);
    cy.findByRole("link", { name: /To do/ }).should(
      "have.attr",
      "aria-current",
      "page",
    );
    cy.get("body").type("/");
    cy.focused().should("have.attr", "type", "search");

    cy.focused().blur();
    cy.get("body").type("?");
    cy.findByRole("dialog", { name: "Keyboard shortcuts" }).should(
      "be.visible",
    );
    cy.get("body").type("{esc}");
    cy.findByRole("dialog").should("not.exist");
  });

  it("remembers dark mode, applied before the app renders", () => {
    cy.findByRole("button", { name: /^Theme/ }).click();
    cy.findByRole("menuitemradio", { name: "Dark" }).click();
    cy.get("html").should("have.class", "dark");

    // The inline script in index.html sets it, before React mounts.
    cy.reload();
    cy.get("html").should("have.class", "dark");
    cy.findByRole("button", { name: "Theme: dark" });
  });
});
