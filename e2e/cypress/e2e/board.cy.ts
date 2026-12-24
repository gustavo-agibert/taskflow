// The board against the real API: columns per status, a keyboard drag
// into an allowed column, a refused one, and collapsed done columns.
describe("board", () => {
  beforeEach(() => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
    cy.findByRole("textbox", { name: "New task title" }).type("Ship it{enter}");
    cy.get("[data-test=task][aria-busy]").should("not.exist");
    cy.findByRole("button", { name: "Board" }).click();
    cy.location("search").should("eq", "?view=board");
  });

  const column = (name: string) =>
    cy.findByRole("region", { name: "Board" }).findByRole("region", { name });

  it("moves a card with the keyboard, and keeps it there", () => {
    column("To do").findByText("Ship it");
    column("Done").findByRole("button", { name: "Expand Done" }); // collapsed
    // Its dot, name and count stay inside the narrow bar.
    column("Done").then(([bar]) => {
      const outer = bar.getBoundingClientRect();
      for (const child of bar.querySelectorAll("*")) {
        const box = child.getBoundingClientRect();
        if (box.width === 0) continue;
        expect(box.left, child.textContent ?? "").to.be.at.least(
          outer.left - 0.5,
        );
        expect(box.right, child.textContent ?? "").to.be.at.most(
          outer.right + 0.5,
        );
      }
    });

    column("To do")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{rightarrow}");
    cy.focused().type(" ");

    column("In progress").findByText("Ship it");
    column("To do").findByText("Nothing here");
    cy.reload();
    column("In progress").findByText("Ship it"); // saved

    column("In progress")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{rightarrow}"); // onto the collapsed Done bar
    cy.focused().type(" ");
    column("Done").findByRole("button", { name: "Expand Done" }).click();
    column("Done").findByText("Ship it");
    cy.get("[data-test=column-count-Done]").should("have.text", "1");
  });

  it("skips columns a card may not move to", () => {
    // Done -> In progress is not allowed by default: from Done, right of
    // nothing and left goes past In progress to To do.
    column("To do")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{rightarrow}{rightarrow}"); // past In progress, onto Done
    cy.focused().type(" ");
    column("Done").findByRole("button", { name: "Expand Done" }).click();
    column("Done").findByText("Ship it");

    column("Done")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{leftarrow}"); // In progress is skipped: lands on To do
    cy.focused().type(" ");
    column("To do").findByText("Ship it");
    column("In progress").findByText("Nothing here");
  });
});
