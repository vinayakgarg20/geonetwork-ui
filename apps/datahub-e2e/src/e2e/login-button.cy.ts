describe('login button', () => {
  const RECORD_PAGE = '/dataset/04bcec79-5b25-4b16-b635-73115f7456e4'

  it('should not be displayed unless configured', () => {
    cy.intercept('GET', '/assets/configuration/default.toml', {
      fixture: 'config-with-languages.toml',
    })
    cy.visit('/search')
    cy.get('datahub-home-header gn-ui-language-switcher').should('be.visible')
    cy.get('gn-ui-results-list-item').should('have.length.gt', 0)
    cy.get('[data-cy=loginButton]').should('not.exist')
  })

  describe('when configured', () => {
    beforeEach(() => {
      cy.intercept('GET', '/assets/configuration/default.toml', {
        fixture: 'config-with-login-button.toml',
      })
    })

    it('should be displayed at the same position in the header of all pages', () => {
      const pages = [
        ['/news', 'datahub-home-header'],
        ['/search', 'datahub-home-header'],
        ['/organisations', 'datahub-home-header'],
        [RECORD_PAGE, 'datahub-record-header'],
        ['/organization/DREAL', 'datahub-organization-header'],
      ]
      let expected: { right: number; top: number }
      for (const [page, header] of pages) {
        cy.visit(page)
        cy.get(`${header} [data-cy=loginButton]`)
          .should('be.visible')
          .and(($button) => {
            const { right, top } = $button[0].getBoundingClientRect()
            expected ??= { right, top }
            expect(right, `right on ${page}`).to.be.closeTo(expected.right, 0.5)
            expect(top, `top on ${page}`).to.be.closeTo(expected.top, 0.5)
          })
      }
    })

    it('should lead to the login page, and back to the current search', () => {
      cy.visit('/search')
      cy.get('gn-ui-fuzzy-search').type('velo{enter}')
      cy.url().should('include', 'q=velo')

      // the login page is given the whole URL of the search, including its query params
      cy.url().then((searchUrl) => {
        cy.get('[data-cy=loginButton]').should(($link) => {
          const loginUrl = new URL($link.prop('href'))
          expect(loginUrl.pathname).to.include('catalog.signin')
          expect(loginUrl.searchParams.get('redirect')).to.equal(searchUrl)
        })
      })
      cy.get('[data-cy=loginButton]').click({ scrollBehavior: false })
      cy.url().should('include', '/catalog.signin?redirect=')
    })

    it('should show the user information and log out from the current page', () => {
      cy.login('barbie', 'p4ssworD_')
      cy.visit('/search?q=velo')
      cy.get('gn-ui-results-list-item').should('have.length', 1)
      cy.get('[data-cy=accountButton]')
        .should('contain.text', 'Barbara Roberts')
        .find('button')
        .click({ scrollBehavior: false })
      cy.get('[data-cy=accountPanel]')
        .should('be.visible')
        .and('contain.text', 'barbie@email.org')
        .and('contain.text', 'Barbie Inc.')
      cy.screenshot({ capture: 'viewport' })

      cy.get('[data-cy=logoutButton] button').click({ scrollBehavior: false })
      cy.get('[data-cy=loginButton]').should('be.visible')
      cy.get('[data-cy=accountButton]').should('not.exist')
      cy.url().should('include', '/search?q=velo')
    })
  })
})
