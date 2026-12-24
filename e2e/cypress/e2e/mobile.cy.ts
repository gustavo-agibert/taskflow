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
    // Wait for the save: until then the row is an optimistic one (busy, its
    // status menu disabled), and a click on it would be dropped.
    cy.get("li[aria-busy]").should("not.exist");
    cy.findByRole("button", { name: /^Status of "A rather long/ }).click();
    cy.findByRole("menuitem", { name: "Done" }).click();
    cy.get("[data-test=count-Done]").should("have.text", "1");
    cy.findByRole("link", { name: /Done/ }).click();
    cy.location("search").should("match", /^\?status=/);
    noSidewaysScroll();
  });

  it("keeps a row's details inside it on a 320px phone, even with a long status name", () => {
    cy.viewport(320, 700);
    cy.gql("{ statuses { id name } }")
      .its("data.statuses")
      .then((statuses: { id: string; name: string }[]) => {
        const todo = statuses.find((s) => s.name === "To do")!;
        cy.gql(
          `mutation { updateStatus(id: "${todo.id}", name: "Waiting on a reply from the client before going on") { errors { message } } }`,
        );
      });
    cy.gql(
      'mutation { createTask(title: "Overdue with notes", description: "Some notes", priority: HIGH, dueOn: "2020-01-01") { errors { message } } }',
    );
    cy.reload();
    cy.findByText("Overdue with notes")
      .closest("li")
      .should(($li) => {
        const li = $li[0];
        const inner =
          li.getBoundingClientRect().bottom -
          parseFloat(getComputedStyle(li).paddingBottom);
        const status = li.querySelector("[data-test=task-status]")!;
        for (const el of [
          li.querySelector("p")!,
          ...Array.from(status.parentElement!.children),
        ]) {
          const r = el.getBoundingClientRect();
          expect(r.height, "visible").to.be.greaterThan(0);
          expect(r.bottom, "inside the row").to.be.at.most(inner + 0.5);
        }
      });
    noSidewaysScroll();
  });

  it("opens a link to the last filter tab with it in view, clear of the fade", () => {
    cy.gql(
      'mutation { createStatus(name: "Waiting on someone else") { status { id } errors { message } } }',
    )
      .its("data.createStatus.status.id")
      .then((id) => {
        // Counts arrive late (as on a slow network) and widen every tab
        // after the first scroll into view.
        cy.intercept("POST", "/graphql", (req) => {
          if (req.body?.operationName === "TaskCounts")
            req.on("response", (res) => res.setDelay(800));
        });
        cy.visit(`/tasks?status=${encodeURIComponent(id)}`);
        cy.get('[data-test="count-Waiting on someone else"]').should(
          "have.text",
          "0",
        );
        cy.findByRole("navigation", { name: "Filter tasks" }).should(
          "have.attr",
          "data-fade-left",
        );
        // Retried: the strip re-scrolls on the frame after the counts widen
        // the tabs (ResizeObserver), not in the same render.
        cy.findByRole("navigation", { name: "Filter tasks" }).should(
          ([nav]) => {
            const strip = nav.getBoundingClientRect();
            const tab = nav
              .querySelector("[aria-current=page]")!
              .getBoundingClientRect();
            expect(tab.left, "left").to.be.at.least(strip.left + 31);
            expect(tab.right, "right").to.be.at.most(strip.right + 0.5);
          },
        );
        noSidewaysScroll();
      });
  });
});
