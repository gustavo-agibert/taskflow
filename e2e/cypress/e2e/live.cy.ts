// Live sync: changes made elsewhere (here, straight through the API, as
// another device would) show up without a reload.
describe("live updates", () => {
  const titles = () =>
    cy
      .findByRole("list", { name: "Tasks" })
      .find("[data-test=task] p:first-of-type");

  beforeEach(() => {
    cy.signUpAndSignIn();
    cy.visit("/tasks");
    cy.findByText("No tasks yet");
    // Subscribed: changes made from now on reach this tab.
    cy.get("[data-test=live-status]").should(
      "have.attr",
      "data-status",
      "live",
    );
  });

  it("shows tasks created, completed and deleted on another device", () => {
    cy.gql(
      'mutation { createTask(title: "From my phone") { task { id } errors { message } } }',
    )
      .its("data.createTask.task.id")
      .then((id) => {
        titles().should("have.text", "From my phone");
        cy.get("[data-test=count-all]").should("have.text", "1");

        cy.gql("{ statuses { id name } }")
          .its("data.statuses")
          .then((statuses: { id: string; name: string }[]) => {
            const done = statuses.find((s) => s.name === "Done")!;
            cy.gql(
              "mutation($id: ID!, $statusId: ID!) { changeTaskStatus(id: $id, statusId: $statusId) { errors { message } } }",
              { id, statusId: done.id },
            );
          });
        cy.findByRole("button", {
          name: 'Status of "From my phone": Done. Change status',
        });
        cy.get("[data-test=count-Done]").should("have.text", "1");

        cy.gql(
          "mutation($id: ID!) { deleteTask(id: $id) { errors { message } } }",
          { id },
        );
        cy.findByText("No tasks yet");
      });
  });
});
