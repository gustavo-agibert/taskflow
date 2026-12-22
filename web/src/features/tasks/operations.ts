import { graphql } from '@/gql'

export const TaskFieldsFragment = graphql(`
  fragment TaskFields on Task {
    __typename
    id
    title
    description
    priority
    dueOn
    completed
    completedAt
    overdue
    position
    createdAt
  }
`)

export const TasksQuery = graphql(`
  query Tasks($status: TaskStatus!, $search: String, $sort: SortMode, $first: Int, $after: String) {
    tasks(status: $status, search: $search, sort: $sort, first: $first, after: $after) {
      edges {
        cursor
        node {
          ...TaskFields
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`)

export const TaskCountsQuery = graphql(`
  query TaskCounts($search: String) {
    taskCounts(search: $search) {
      total
      pending
      completed
    }
  }
`)

export const CreateTaskMutation = graphql(`
  mutation CreateTask(
    $title: String!
    $description: String
    $priority: TaskPriority
    $dueOn: ISO8601Date
  ) {
    createTask(title: $title, description: $description, priority: $priority, dueOn: $dueOn) {
      __typename
      task {
        ...TaskFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const UpdateTaskMutation = graphql(`
  mutation UpdateTask(
    $id: ID!
    $title: String
    $description: String
    $priority: TaskPriority
    $dueOn: ISO8601Date
  ) {
    updateTask(
      id: $id
      title: $title
      description: $description
      priority: $priority
      dueOn: $dueOn
    ) {
      __typename
      task {
        ...TaskFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const CompleteTaskMutation = graphql(`
  mutation CompleteTask($id: ID!) {
    completeTask(id: $id) {
      __typename
      task {
        ...TaskFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const ReopenTaskMutation = graphql(`
  mutation ReopenTask($id: ID!) {
    reopenTask(id: $id) {
      __typename
      task {
        ...TaskFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const DeleteTaskMutation = graphql(`
  mutation DeleteTask($id: ID!) {
    deleteTask(id: $id) {
      __typename
      task {
        __typename
        id
      }
      errors {
        path
        message
      }
    }
  }
`)

export const RestoreTaskMutation = graphql(`
  mutation RestoreTask($id: ID!) {
    restoreTask(id: $id) {
      __typename
      task {
        ...TaskFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const UpdatePreferencesMutation = graphql(`
  mutation UpdatePreferences($sortMode: SortMode!) {
    updatePreferences(sortMode: $sortMode) {
      __typename
      user {
        __typename
        id
        sortMode
      }
      errors {
        path
        message
      }
    }
  }
`)

export const MoveTaskMutation = graphql(`
  mutation MoveTask($id: ID!, $afterId: ID) {
    moveTask(id: $id, afterId: $afterId) {
      __typename
      movedTasks {
        __typename
        id
        position
      }
      errors {
        path
        message
      }
    }
  }
`)

export const TaskEventsSubscription = graphql(`
  subscription TaskEvents {
    taskEvents {
      __typename
      kind
      afterId
      origin
      task {
        ...TaskFields
      }
    }
  }
`)
