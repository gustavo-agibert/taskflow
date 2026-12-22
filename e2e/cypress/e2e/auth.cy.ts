// Full account flow against the real API (RAILS_ENV=e2e): sign up, sign in,
// reload (session cookie survives), sign out.
describe('authentication', () => {
  const password = 's3cret-pass'
  const email = () => `user-${Date.now()}-${Cypress._.random(1e6)}@example.com`

  it('signs up, then signs in, keeps the session on reload, and signs out', () => {
    const address = email()

    cy.visit('/tasks')
    cy.location('pathname').should('eq', '/sign-in')

    cy.contains('a', 'Create an account').click()
    cy.get('[data-test=sign-up-form]').within(() => {
      cy.get('input[type=email]').type(address)
      cy.get('input[autocomplete=new-password]').first().type(password)
      cy.get('input[autocomplete=new-password]').last().type(password)
      cy.contains('button', 'Create account').click()
    })

    cy.location('pathname').should('eq', '/sign-in')
    cy.contains('Account created. Please sign in.')
    cy.get('input[type=email]').should('have.value', address)
    cy.get('input[type=password]').type(`${password}{enter}`)

    cy.location('pathname').should('eq', '/tasks')
    cy.get('[data-test=current-user]').should('have.text', address)

    cy.reload()
    cy.get('[data-test=current-user]').should('have.text', address)

    cy.contains('button', 'Sign out').click()
    cy.location('pathname').should('eq', '/sign-in')
    cy.visit('/tasks')
    cy.location('pathname').should('eq', '/sign-in')
  })

  it('shows a generic error for a wrong password', () => {
    cy.visit('/sign-in')
    cy.get('input[type=email]').type('nobody@example.com')
    cy.get('input[type=password]').type('wrong-pass{enter}')

    cy.get('[role=alert]').should('contain', 'Invalid email address or password')
  })
})
