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
    // To do -> right twice: In progress, then Done (both allowed).
    column("To do")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{rightarrow}{rightarrow}");
    cy.focused().type(" ");
    // Done is collapsed, so focus goes to its Expand button.
    cy.focused().should("have.attr", "aria-label", "Expand Done");
    column("Done").findByRole("button", { name: "Expand Done" }).click();
    column("Done").findByText("Ship it");

    // Done -> In progress is not allowed: Left skips it and lands on To do.
    column("Done")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{leftarrow}");
    cy.focused().type(" ");
    column("To do").findByText("Ship it");
    column("In progress").findByText("Nothing here");
    // Focus followed the card.
    cy.focused().should(
      "have.attr",
      "aria-label",
      'Move "Ship it" to another column',
    );
  });

  it("drops on a collapsed column in the middle, not the wider one after it", () => {
    cy.findByRole("button", { name: "Manage statuses" }).click();
    cy.findByRole("dialog", { name: "Statuses" })
      .findByRole("button", { name: "Move Done up" })
      .click();
    cy.findByRole("dialog", { name: "Statuses" })
      .findAllByRole("textbox", { name: /^Name of/ })
      .first()
      .should("have.value", "To do");
    cy.get("body").type("{esc}");
    cy.findByRole("region", { name: "Board" })
      .findAllByRole("region")
      .should(($columns) =>
        expect(
          $columns.toArray().map((c) => c.getAttribute("aria-label")),
        ).to.deep.equal(["To do", "Done", "In progress"]),
      );

    column("To do")
      .findByRole("button", { name: 'Move "Ship it" to another column' })
      .focus()
      .type(" ");
    cy.focused().type("{rightarrow}"); // onto the narrow Done bar
    cy.focused().type(" ");

    cy.get("[data-test=column-count-Done]").should("have.text", "1");
    column("In progress").findByText("Nothing here");
  });
});
