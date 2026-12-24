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
    status {
      __typename
      id
    }
    overdue
    position
    createdAt
  }
`)

export const TasksQuery = graphql(`
  query Tasks($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {
    tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {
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

export const StatusFieldsFragment = graphql(`
  fragment StatusFields on Status {
    __typename
    id
    name
    kind
    color
    position
    isDefault
    nextStatuses {
      __typename
      id
    }
  }
`)

export const StatusesQuery = graphql(`
  query Statuses {
    statuses {
      ...StatusFields
    }
  }
`)

// Named TaskCounts so the cache rules that refetch counts after every
// change (refetchIfIncomplete) keep working.
export const TaskCountsQuery = graphql(`
  query TaskCounts($search: String) {
    statusCounts(search: $search) {
      __typename
      statusId
      count
    }
  }
`)

export const ChangeTaskStatusMutation = graphql(`
  mutation ChangeTaskStatus($id: ID!, $statusId: ID!) {
    changeTaskStatus(id: $id, statusId: $statusId) {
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

export const CreateStatusMutation = graphql(`
  mutation CreateStatus($name: String!, $kind: StatusKind, $color: StatusColor) {
    createStatus(name: $name, kind: $kind, color: $color) {
      __typename
      statuses {
        ...StatusFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const UpdateStatusMutation = graphql(`
  mutation UpdateStatus(
    $id: ID!
    $name: String
    $color: StatusColor
    $kind: StatusKind
    $isDefault: Boolean
  ) {
    updateStatus(id: $id, name: $name, color: $color, kind: $kind, isDefault: $isDefault) {
      __typename
      statuses {
        ...StatusFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const ReorderStatusesMutation = graphql(`
  mutation ReorderStatuses($ids: [ID!]!) {
    reorderStatuses(ids: $ids) {
      __typename
      statuses {
        ...StatusFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const DeleteStatusMutation = graphql(`
  mutation DeleteStatus($id: ID!, $moveTasksTo: ID) {
    deleteStatus(id: $id, moveTasksTo: $moveTasksTo) {
      __typename
      statuses {
        ...StatusFields
      }
      movedTaskCount
      errors {
        path
        message
      }
    }
  }
`)

export const SetStatusTransitionsMutation = graphql(`
  mutation SetStatusTransitions($id: ID!, $toStatusIds: [ID!]!) {
    setStatusTransitions(id: $id, toStatusIds: $toStatusIds) {
      __typename
      statuses {
        ...StatusFields
      }
      errors {
        path
        message
      }
    }
  }
`)

export const StatusEventsSubscription = graphql(`
  subscription StatusEvents {
    statusEvents {
      __typename
      origin
      statuses {
        ...StatusFields
      }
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
