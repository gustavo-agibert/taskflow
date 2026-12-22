import type { CodegenConfig } from '@graphql-codegen/cli'

// Types come from the API's committed schema.graphql, so a backend change
// that breaks the frontend fails `npm run typecheck` (and CI).
const config: CodegenConfig = {
  schema: '../api/schema.graphql',
  documents: ['src/**/*.{ts,tsx}', '!src/gql/**'],
  ignoreNoDocuments: true,
  generates: {
    './src/gql/': {
      preset: 'client',
      // Fragments are still colocated with the components that use them, but
      // not masked: optimistic responses and cache writes then type-check
      // against plain objects.
      presetConfig: { fragmentMasking: false },
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        scalars: { ISO8601Date: 'string', ISO8601DateTime: 'string' },
      },
    },
  },
}

export default config
