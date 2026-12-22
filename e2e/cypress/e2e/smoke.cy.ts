describe('smoke', () => {
  it('loads the app and reaches the API through the proxy', () => {
    cy.visit('/')
    cy.contains('h1', 'TaskFlow')
    cy.get('[data-test=api-status]').should('have.text', 'API: up')
  })
})
