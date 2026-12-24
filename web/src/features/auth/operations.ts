import { graphql } from '@/gql'

export const MeQuery = graphql(`
  query Me {
    me {
      id
      emailAddress
      sortMode
      onboarded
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
        onboarded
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

// The welcome tour was shown: it won't open by itself again. Returns the
// user, so Apollo updates `me.onboarded` in the cache.
export const CompleteOnboardingMutation = graphql(`
  mutation CompleteOnboarding {
    completeOnboarding {
      user {
        id
        onboarded
      }
      errors {
        path
        message
      }
    }
  }
`)
