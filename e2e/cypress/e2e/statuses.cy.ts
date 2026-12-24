// Custom statuses against the real API: add one (connected to the open
// statuses), remove its moves out,
// move a task there with its status menu, then delete it, moving its task.
describe("statuses", () => {
  beforeEach(() => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
  });

  it("adds a status, moves a task into it, and deletes it", () => {
    cy.findByRole("textbox", { name: "New task title" }).type("Ship it{enter}");
    cy.get("[data-test=task][aria-busy]").should("not.exist");

    cy.findByRole("button", { name: "Manage statuses" }).click();
    cy.findByRole("dialog", { name: "Statuses" }).within(() => {
      cy.findByRole("textbox", { name: "New status name" }).type("Review");
      cy.findByRole("button", { name: "Add status" }).click();
      cy.findByRole("textbox", { name: "Name of Review" });
      // A new open status starts connected both ways to every open status,
      // and on to every done one.
      cy.findByRole("checkbox", {
        name: "Allow moving from To do to Review",
      }).should("have.attr", "aria-checked", "true");
      // Take away the moves out of Review, to check a dead end below.
      for (const to of ["To do", "In progress", "Done"]) {
        cy.findByRole("checkbox", { name: `Allow moving from Review to ${to}` })
          .should("have.attr", "aria-checked", "true")
          .click();
        cy.findByRole("checkbox", {
          name: `Allow moving from Review to ${to}`,
        }).should("have.attr", "aria-checked", "false");
      }
    });
    cy.get("body").type("{esc}");

    cy.findByRole("button", {
      name: 'Status of "Ship it": To do. Change status',
    }).click();
    cy.findByRole("menuitem", { name: "Review" }).click();
    // No moves out of Review yet: a plain badge, not a menu.
    cy.get("[data-test=task-status]").should("have.text", "Review");
    cy.get("[data-test=count-Review]").should("have.text", "1");

    cy.reload(); // saved, not just optimistic
    cy.get("[data-test=task-status]").should("have.text", "Review");

    cy.findByRole("button", { name: "Manage statuses" }).click();
    cy.findByRole("dialog", { name: "Statuses" }).within(() => {
      cy.findByRole("button", { name: "Delete Review" }).click();
      cy.findByText("Move its 1 task to");
      cy.findByRole("combobox", { name: "Move tasks from Review to" }).select(
        "Done",
      );
      cy.findByRole("group", { name: "Delete Review" })
        .findByRole("button", { name: "Delete Review" })
        .click();
      cy.findByRole("textbox", { name: "Name of Review" }).should("not.exist");
    });
    cy.get("body").type("{esc}");

    cy.findByRole("button", {
      name: 'Status of "Ship it": Done. Change status',
    });
    cy.get("[data-test=count-Done]").should("have.text", "1");

    // New tasks start where the user says.
    cy.findByRole("button", { name: "Manage statuses" }).click();
    cy.findByRole("dialog", { name: "Statuses" }).within(() => {
      cy.findByRole("combobox", { name: "New tasks start in" }).select(
        "In progress",
      );
      cy.findByRole("combobox", { name: "New tasks start in" })
        .find("option:selected")
        .should("have.text", "In progress");
    });
    cy.get("body").type("{esc}");
    cy.findByRole("textbox", { name: "New task title" }).type(
      "Already started{enter}",
    );
    cy.findByRole("button", {
      name: 'Status of "Already started": In progress. Change status',
    });
  });
});
