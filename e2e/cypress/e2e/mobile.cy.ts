// A phone-sized screen: everything fits without sideways scrolling and the
// main flows still work.
describe("mobile", () => {
  beforeEach(() => {
    cy.viewport("iphone-x");
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
  });

  const noSidewaysScroll = () =>
    cy.document().should((doc) => {
      expect(doc.documentElement.scrollWidth).to.be.at.most(
        doc.documentElement.clientWidth,
      );
    });

  it("fits the screen and keeps the main flows working", () => {
    noSidewaysScroll();
    cy.findByRole("textbox", { name: "New task title" }).type(
      "A rather long task title that has to wrap on a narrow phone screen{enter}",
    );
    cy.findByRole("checkbox", { name: /^Move "A rather long/ }).click();
    cy.get("[data-test=count-Done]").should("have.text", "1");
    cy.findByRole("link", { name: /Done/ }).click();
    cy.location("search").should("match", /^\?status=/);
    noSidewaysScroll();
  });
});
