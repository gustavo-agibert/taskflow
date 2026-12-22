import { graphql } from '@/gql'

export const MeQuery = graphql(`
  query Me {
    me {
      id
      emailAddress
      sortMode
    }
  }
`)

export const SignUpMutation = graphql(`
  mutation SignUp($emailAddress: String!, $password: String!, $passwordConfirmation: String!) {
    signUp(
      emailAddress: $emailAddress
      password: $password
      passwordConfirmation: $passwordConfirmation
    ) {
      user {
        id
      }
      errors {
        path
        message
      }
    }
  }
`)

export const SignInMutation = graphql(`
  mutation SignIn($emailAddress: String!, $password: String!) {
    signIn(emailAddress: $emailAddress, password: $password) {
      user {
        id
        emailAddress
        sortMode
      }
      errors {
        path
        message
      }
    }
  }
`)

export const SignOutMutation = graphql(`
  mutation SignOut {
    signOut {
      success
    }
  }
`)
