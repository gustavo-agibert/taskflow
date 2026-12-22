// Every sort order against the real API's ordering (SQL), including tasks
// added while the list is open, and paging through a long list.
describe("sorting and paging", () => {
  const titles = () =>
    cy
      .findByRole("list", { name: "Tasks" })
      .find("[data-test=task] p:first-of-type");
  const order = (expected: string[]) =>
    titles().should(($p) =>
      expect($p.toArray().map((p) => p.textContent)).to.deep.eq(expected),
    );
  const create = (title: string, extra = "") =>
    cy
      .gql(
        `mutation { createTask(title: "${title}"${extra}) { errors { message } } }`,
      )
      .its("data.createTask.errors")
      .should("be.empty");

  beforeEach(() => {
    cy.signUpAndSignIn();
  });

  it("orders by due date and by priority, and places new tasks where they belong", () => {
    create("No date, high", ", priority: HIGH");
    create("Due later", ', dueOn: "2031-06-01", priority: LOW');
    create("Due soon", ', dueOn: "2031-01-01"');
    cy.visit("/tasks");

    cy.findByRole("combobox", { name: "Sort" }).select("Due date");
    order(["Due soon", "Due later", "No date, high"]); // undated last

    // Typed in this tab: lands in its due-date place, not on top.
    cy.findByLabelText("Due date").type("2031-03-01");
    cy.findByRole("textbox", { name: "New task title" }).type(
      "Due middle{enter}",
    );
    order(["Due soon", "Due middle", "Due later", "No date, high"]);

    // From another device: same rule.
    create("Due first", ', dueOn: "2030-12-01"');
    order([
      "Due first",
      "Due soon",
      "Due middle",
      "Due later",
      "No date, high",
    ]);

    cy.findByRole("combobox", { name: "Sort" }).select("Priority");
    titles().first().should("have.text", "No date, high");
    titles().last().should("have.text", "Due later"); // the only LOW

    cy.reload();
    titles().first().should("have.text", "No date, high");
  });

  it("loads more as you scroll, without gaps or repeats", () => {
    // 30 tasks: more than one page (25).
    const ids = Cypress._.range(1, 31);
    cy.wrap(ids).each((i: number) =>
      create(`Task ${String(i).padStart(2, "0")}`),
    );
    cy.visit("/tasks");

    titles().should("have.length", 25);
    titles().last().scrollIntoView();
    titles().should("have.length", 30);
    titles().should(($p) => {
      const seen = $p.toArray().map((p) => p.textContent);
      expect(new Set(seen).size).to.eq(30);
      expect(seen[0]).to.eq("Task 30"); // newest first
      expect(seen[29]).to.eq("Task 01");
    });
  });
});
