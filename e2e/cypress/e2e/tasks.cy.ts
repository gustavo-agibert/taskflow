// The task list against the real API: create, edit, complete, filter,
// search, delete + undo, and the saved sort preference.
describe("tasks", () => {
  beforeEach(() => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
  });

  const add = (title: string, priority = "MEDIUM") => {
    cy.findByRole("combobox", { name: "Priority" }).select(priority);
    cy.findByRole("textbox", { name: "New task title" }).type(
      `${title}{enter}`,
    );
    cy.findByRole("list", { name: "Tasks" }).within(() => cy.findByText(title));
  };
  const titles = () =>
    cy
      .findByRole("list", { name: "Tasks" })
      .find("[data-test=task] p:first-of-type");

  it("creates, edits, completes, filters and searches tasks", () => {
    add("Buy milk");
    add("Write report", "HIGH");
    titles().first().should("have.text", "Write report"); // newest first
    cy.get("[data-test=count-all]").should("have.text", "2");

    cy.findByRole("button", { name: 'Edit "Buy milk"' }).click();
    cy.findByLabelText("Title").clear().type("Buy oat milk");
    cy.findByLabelText("Description").type("The barista one");
    cy.findByRole("button", { name: "Save" }).click();
    cy.findByText("The barista one");

    cy.findByRole("button", {
      name: 'Status of "Buy oat milk": To do. Change status',
    }).click();
    cy.findByRole("menuitem", { name: "Done" }).click();
    cy.findByRole("button", {
      name: 'Status of "Buy oat milk": Done. Change status',
    });
    cy.get("[data-test=count-Done]").should("have.text", "1");

    cy.findByRole("link", { name: /To do/ }).click();
    cy.location("search").should("match", /^\?status=/);
    titles().should("have.length", 1).and("have.text", "Write report");

    cy.findByRole("link", { name: /Done/ }).click();
    titles()
      .should("have.length", 1)
      .and("have.text", "Buy oat milk (completed)"); // the hidden "(completed)" is for screen readers

    cy.findByRole("link", { name: /All/ }).click();
    cy.findByRole("searchbox", { name: "Search tasks" }).type("report");
    cy.location("search").should("eq", "?q=report");
    titles().should("have.length", 1).and("have.text", "Write report");

    // The URL is the state: a reload shows the same view.
    cy.reload();
    titles().should("have.length", 1).and("have.text", "Write report");
  });

  it("creates a task with a description", () => {
    cy.findByRole("textbox", { name: "New task title" }).type("Plan trip");
    cy.findByRole("button", { name: "Details" }).click();
    cy.findByRole("textbox", { name: "New task description" }).type(
      "Book flights{enter}Find a hotel{ctrl+enter}",
    );
    cy.findByRole("list", { name: "Tasks" }).within(() => {
      cy.findByText("Plan trip");
      cy.findByText(/Book flights\s+Find a hotel/);
    });
    cy.get("[data-test=task][aria-busy]").should("not.exist");
    cy.reload();
    cy.findByText(/Book flights\s+Find a hotel/); // saved, not just optimistic
  });

  it("deletes a task and brings it back with undo", () => {
    add("Buy milk");
    cy.findByRole("button", { name: 'Delete "Buy milk"' }).click();
    cy.findByText("No tasks yet");
    cy.get("[data-test=count-all]").should("have.text", "0");
    cy.findByRole("button", { name: "Undo" }).click();
    titles().should("have.text", "Buy milk");
    cy.get("[data-test=count-all]").should("have.text", "1");
  });

  it("remembers the sort order across reloads", () => {
    add("Low one", "LOW");
    add("High one", "HIGH");
    titles().first().should("have.text", "High one");

    cy.findByRole("combobox", { name: "Sort" }).select("Priority");
    add("Medium one");
    titles().should(($p) =>
      expect($p.toArray().map((p) => p.textContent)).to.deep.eq([
        "High one",
        "Medium one",
        "Low one",
      ]),
    );

    cy.reload();
    cy.findByRole("combobox", { name: "Sort" }).should(
      "have.value",
      "PRIORITY",
    );
    titles().first().should("have.text", "High one");
  });

  it("reorders tasks with the keyboard in manual order, and keeps the order", () => {
    cy.findByRole("combobox", { name: "Sort" }).select("My order");
    add("Third");
    add("Second");
    add("First");
    titles().should(($p) =>
      expect($p.toArray().map((p) => p.textContent)).to.deep.eq([
        "First",
        "Second",
        "Third",
      ]),
    );

    // dnd-kit keyboard sensor: Space picks up, arrows move, Space drops.
    cy.findByRole("button", { name: 'Reorder "First"' }).focus().type(" ");
    cy.focused().type("{downArrow}");
    cy.focused().type("{downArrow}");
    cy.focused().type(" ");
    titles().should(($p) =>
      expect($p.toArray().map((p) => p.textContent)).to.deep.eq([
        "Second",
        "Third",
        "First",
      ]),
    );

    cy.reload();
    titles().should(($p) =>
      expect($p.toArray().map((p) => p.textContent)).to.deep.eq([
        "Second",
        "Third",
        "First",
      ]),
    );

    const order = (expected: string[]) =>
      titles().should(($p) =>
        expect($p.toArray().map((p) => p.textContent)).to.deep.eq(expected),
      );

    // Up: "First" back to the top.
    cy.findByRole("button", { name: 'Reorder "First"' }).focus().type(" ");
    cy.focused().type("{upArrow}");
    cy.focused().type("{upArrow}");
    cy.focused().type(" ");
    order(["First", "Second", "Third"]);

    // Escape cancels: nothing moves, nothing is saved.
    cy.findByRole("button", { name: 'Reorder "First"' }).focus().type(" ");
    cy.focused().type("{downArrow}");
    cy.focused().type("{esc}");
    order(["First", "Second", "Third"]);
    cy.reload();
    order(["First", "Second", "Third"]);
  });
});
