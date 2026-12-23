/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  query Me {\n    me {\n      id\n      emailAddress\n      sortMode\n    }\n  }\n": typeof types.MeDocument,
    "\n  mutation SignUp($emailAddress: String!, $password: String!, $passwordConfirmation: String!) {\n    signUp(\n      emailAddress: $emailAddress\n      password: $password\n      passwordConfirmation: $passwordConfirmation\n    ) {\n      user {\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.SignUpDocument,
    "\n  mutation SignIn($emailAddress: String!, $password: String!) {\n    signIn(emailAddress: $emailAddress, password: $password) {\n      user {\n        id\n        emailAddress\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.SignInDocument,
    "\n  mutation SignOut {\n    signOut {\n      success\n    }\n  }\n": typeof types.SignOutDocument,
    "\n  query List($statusId: ID, $search: String, $sort: SortMode) {\n    tasks(statusId: $statusId, search: $search, sort: $sort) {\n      edges {\n        cursor\n        node {\n          id\n          completed\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.ListDocument,
    "\n        fragment New on Task {\n          id\n          completed\n        }\n      ": typeof types.NewFragmentDoc,
    "\n        fragment S on Task {\n          id\n          completed\n        }\n      ": typeof types.SFragmentDoc,
    "\n        fragment D on Task {\n          id\n          completed\n        }\n      ": typeof types.DFragmentDoc,
    "\n  fragment TaskFields on Task {\n    __typename\n    id\n    title\n    description\n    priority\n    dueOn\n    completed\n    completedAt\n    status {\n      __typename\n      id\n    }\n    overdue\n    position\n    createdAt\n  }\n": typeof types.TaskFieldsFragmentDoc,
    "\n  query Tasks($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {\n    tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {\n      edges {\n        cursor\n        node {\n          ...TaskFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": typeof types.TasksDocument,
    "\n  fragment StatusFields on Status {\n    __typename\n    id\n    name\n    kind\n    color\n    position\n    isDefault\n    nextStatuses {\n      __typename\n      id\n    }\n  }\n": typeof types.StatusFieldsFragmentDoc,
    "\n  query Statuses {\n    statuses {\n      ...StatusFields\n    }\n  }\n": typeof types.StatusesDocument,
    "\n  query TaskCounts($search: String) {\n    statusCounts(search: $search) {\n      __typename\n      statusId\n      count\n    }\n  }\n": typeof types.TaskCountsDocument,
    "\n  mutation ChangeTaskStatus($id: ID!, $statusId: ID!) {\n    changeTaskStatus(id: $id, statusId: $statusId) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.ChangeTaskStatusDocument,
    "\n  mutation CreateStatus($name: String!, $kind: StatusKind, $color: StatusColor) {\n    createStatus(name: $name, kind: $kind, color: $color) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.CreateStatusDocument,
    "\n  mutation UpdateStatus(\n    $id: ID!\n    $name: String\n    $color: StatusColor\n    $kind: StatusKind\n    $isDefault: Boolean\n  ) {\n    updateStatus(id: $id, name: $name, color: $color, kind: $kind, isDefault: $isDefault) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.UpdateStatusDocument,
    "\n  mutation ReorderStatuses($ids: [ID!]!) {\n    reorderStatuses(ids: $ids) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.ReorderStatusesDocument,
    "\n  mutation DeleteStatus($id: ID!, $moveTasksTo: ID) {\n    deleteStatus(id: $id, moveTasksTo: $moveTasksTo) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      movedTaskCount\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.DeleteStatusDocument,
    "\n  mutation SetStatusTransitions($id: ID!, $toStatusIds: [ID!]!) {\n    setStatusTransitions(id: $id, toStatusIds: $toStatusIds) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.SetStatusTransitionsDocument,
    "\n  subscription StatusEvents {\n    statusEvents {\n      __typename\n      origin\n      statuses {\n        ...StatusFields\n      }\n    }\n  }\n": typeof types.StatusEventsDocument,
    "\n  mutation CreateTask(\n    $title: String!\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    createTask(title: $title, description: $description, priority: $priority, dueOn: $dueOn) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.CreateTaskDocument,
    "\n  mutation UpdateTask(\n    $id: ID!\n    $title: String\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    updateTask(\n      id: $id\n      title: $title\n      description: $description\n      priority: $priority\n      dueOn: $dueOn\n    ) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.UpdateTaskDocument,
    "\n  mutation CompleteTask($id: ID!) {\n    completeTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.CompleteTaskDocument,
    "\n  mutation ReopenTask($id: ID!) {\n    reopenTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.ReopenTaskDocument,
    "\n  mutation DeleteTask($id: ID!) {\n    deleteTask(id: $id) {\n      __typename\n      task {\n        __typename\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.DeleteTaskDocument,
    "\n  mutation RestoreTask($id: ID!) {\n    restoreTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.RestoreTaskDocument,
    "\n  mutation UpdatePreferences($sortMode: SortMode!) {\n    updatePreferences(sortMode: $sortMode) {\n      __typename\n      user {\n        __typename\n        id\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.UpdatePreferencesDocument,
    "\n  mutation MoveTask($id: ID!, $afterId: ID) {\n    moveTask(id: $id, afterId: $afterId) {\n      __typename\n      movedTasks {\n        __typename\n        id\n        position\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": typeof types.MoveTaskDocument,
    "\n  subscription TaskEvents {\n    taskEvents {\n      __typename\n      kind\n      afterId\n      origin\n      task {\n        ...TaskFields\n      }\n    }\n  }\n": typeof types.TaskEventsDocument,
    "\n  subscription Events {\n    taskEvents {\n      kind\n    }\n  }\n": typeof types.EventsDocument,
    "\n  subscription Other {\n    taskEvents {\n      kind\n    }\n  }\n": typeof types.OtherDocument,
};
const documents: Documents = {
    "\n  query Me {\n    me {\n      id\n      emailAddress\n      sortMode\n    }\n  }\n": types.MeDocument,
    "\n  mutation SignUp($emailAddress: String!, $password: String!, $passwordConfirmation: String!) {\n    signUp(\n      emailAddress: $emailAddress\n      password: $password\n      passwordConfirmation: $passwordConfirmation\n    ) {\n      user {\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.SignUpDocument,
    "\n  mutation SignIn($emailAddress: String!, $password: String!) {\n    signIn(emailAddress: $emailAddress, password: $password) {\n      user {\n        id\n        emailAddress\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.SignInDocument,
    "\n  mutation SignOut {\n    signOut {\n      success\n    }\n  }\n": types.SignOutDocument,
    "\n  query List($statusId: ID, $search: String, $sort: SortMode) {\n    tasks(statusId: $statusId, search: $search, sort: $sort) {\n      edges {\n        cursor\n        node {\n          id\n          completed\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.ListDocument,
    "\n        fragment New on Task {\n          id\n          completed\n        }\n      ": types.NewFragmentDoc,
    "\n        fragment S on Task {\n          id\n          completed\n        }\n      ": types.SFragmentDoc,
    "\n        fragment D on Task {\n          id\n          completed\n        }\n      ": types.DFragmentDoc,
    "\n  fragment TaskFields on Task {\n    __typename\n    id\n    title\n    description\n    priority\n    dueOn\n    completed\n    completedAt\n    status {\n      __typename\n      id\n    }\n    overdue\n    position\n    createdAt\n  }\n": types.TaskFieldsFragmentDoc,
    "\n  query Tasks($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {\n    tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {\n      edges {\n        cursor\n        node {\n          ...TaskFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n": types.TasksDocument,
    "\n  fragment StatusFields on Status {\n    __typename\n    id\n    name\n    kind\n    color\n    position\n    isDefault\n    nextStatuses {\n      __typename\n      id\n    }\n  }\n": types.StatusFieldsFragmentDoc,
    "\n  query Statuses {\n    statuses {\n      ...StatusFields\n    }\n  }\n": types.StatusesDocument,
    "\n  query TaskCounts($search: String) {\n    statusCounts(search: $search) {\n      __typename\n      statusId\n      count\n    }\n  }\n": types.TaskCountsDocument,
    "\n  mutation ChangeTaskStatus($id: ID!, $statusId: ID!) {\n    changeTaskStatus(id: $id, statusId: $statusId) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.ChangeTaskStatusDocument,
    "\n  mutation CreateStatus($name: String!, $kind: StatusKind, $color: StatusColor) {\n    createStatus(name: $name, kind: $kind, color: $color) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.CreateStatusDocument,
    "\n  mutation UpdateStatus(\n    $id: ID!\n    $name: String\n    $color: StatusColor\n    $kind: StatusKind\n    $isDefault: Boolean\n  ) {\n    updateStatus(id: $id, name: $name, color: $color, kind: $kind, isDefault: $isDefault) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.UpdateStatusDocument,
    "\n  mutation ReorderStatuses($ids: [ID!]!) {\n    reorderStatuses(ids: $ids) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.ReorderStatusesDocument,
    "\n  mutation DeleteStatus($id: ID!, $moveTasksTo: ID) {\n    deleteStatus(id: $id, moveTasksTo: $moveTasksTo) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      movedTaskCount\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.DeleteStatusDocument,
    "\n  mutation SetStatusTransitions($id: ID!, $toStatusIds: [ID!]!) {\n    setStatusTransitions(id: $id, toStatusIds: $toStatusIds) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.SetStatusTransitionsDocument,
    "\n  subscription StatusEvents {\n    statusEvents {\n      __typename\n      origin\n      statuses {\n        ...StatusFields\n      }\n    }\n  }\n": types.StatusEventsDocument,
    "\n  mutation CreateTask(\n    $title: String!\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    createTask(title: $title, description: $description, priority: $priority, dueOn: $dueOn) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.CreateTaskDocument,
    "\n  mutation UpdateTask(\n    $id: ID!\n    $title: String\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    updateTask(\n      id: $id\n      title: $title\n      description: $description\n      priority: $priority\n      dueOn: $dueOn\n    ) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.UpdateTaskDocument,
    "\n  mutation CompleteTask($id: ID!) {\n    completeTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.CompleteTaskDocument,
    "\n  mutation ReopenTask($id: ID!) {\n    reopenTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.ReopenTaskDocument,
    "\n  mutation DeleteTask($id: ID!) {\n    deleteTask(id: $id) {\n      __typename\n      task {\n        __typename\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.DeleteTaskDocument,
    "\n  mutation RestoreTask($id: ID!) {\n    restoreTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.RestoreTaskDocument,
    "\n  mutation UpdatePreferences($sortMode: SortMode!) {\n    updatePreferences(sortMode: $sortMode) {\n      __typename\n      user {\n        __typename\n        id\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.UpdatePreferencesDocument,
    "\n  mutation MoveTask($id: ID!, $afterId: ID) {\n    moveTask(id: $id, afterId: $afterId) {\n      __typename\n      movedTasks {\n        __typename\n        id\n        position\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n": types.MoveTaskDocument,
    "\n  subscription TaskEvents {\n    taskEvents {\n      __typename\n      kind\n      afterId\n      origin\n      task {\n        ...TaskFields\n      }\n    }\n  }\n": types.TaskEventsDocument,
    "\n  subscription Events {\n    taskEvents {\n      kind\n    }\n  }\n": types.EventsDocument,
    "\n  subscription Other {\n    taskEvents {\n      kind\n    }\n  }\n": types.OtherDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Me {\n    me {\n      id\n      emailAddress\n      sortMode\n    }\n  }\n"): (typeof documents)["\n  query Me {\n    me {\n      id\n      emailAddress\n      sortMode\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignUp($emailAddress: String!, $password: String!, $passwordConfirmation: String!) {\n    signUp(\n      emailAddress: $emailAddress\n      password: $password\n      passwordConfirmation: $passwordConfirmation\n    ) {\n      user {\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SignUp($emailAddress: String!, $password: String!, $passwordConfirmation: String!) {\n    signUp(\n      emailAddress: $emailAddress\n      password: $password\n      passwordConfirmation: $passwordConfirmation\n    ) {\n      user {\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignIn($emailAddress: String!, $password: String!) {\n    signIn(emailAddress: $emailAddress, password: $password) {\n      user {\n        id\n        emailAddress\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SignIn($emailAddress: String!, $password: String!) {\n    signIn(emailAddress: $emailAddress, password: $password) {\n      user {\n        id\n        emailAddress\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SignOut {\n    signOut {\n      success\n    }\n  }\n"): (typeof documents)["\n  mutation SignOut {\n    signOut {\n      success\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query List($statusId: ID, $search: String, $sort: SortMode) {\n    tasks(statusId: $statusId, search: $search, sort: $sort) {\n      edges {\n        cursor\n        node {\n          id\n          completed\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query List($statusId: ID, $search: String, $sort: SortMode) {\n    tasks(statusId: $statusId, search: $search, sort: $sort) {\n      edges {\n        cursor\n        node {\n          id\n          completed\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n        fragment New on Task {\n          id\n          completed\n        }\n      "): (typeof documents)["\n        fragment New on Task {\n          id\n          completed\n        }\n      "];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n        fragment S on Task {\n          id\n          completed\n        }\n      "): (typeof documents)["\n        fragment S on Task {\n          id\n          completed\n        }\n      "];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n        fragment D on Task {\n          id\n          completed\n        }\n      "): (typeof documents)["\n        fragment D on Task {\n          id\n          completed\n        }\n      "];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment TaskFields on Task {\n    __typename\n    id\n    title\n    description\n    priority\n    dueOn\n    completed\n    completedAt\n    status {\n      __typename\n      id\n    }\n    overdue\n    position\n    createdAt\n  }\n"): (typeof documents)["\n  fragment TaskFields on Task {\n    __typename\n    id\n    title\n    description\n    priority\n    dueOn\n    completed\n    completedAt\n    status {\n      __typename\n      id\n    }\n    overdue\n    position\n    createdAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Tasks($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {\n    tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {\n      edges {\n        cursor\n        node {\n          ...TaskFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"): (typeof documents)["\n  query Tasks($statusId: ID, $search: String, $sort: SortMode, $first: Int, $after: String) {\n    tasks(statusId: $statusId, search: $search, sort: $sort, first: $first, after: $after) {\n      edges {\n        cursor\n        node {\n          ...TaskFields\n        }\n      }\n      pageInfo {\n        hasNextPage\n        endCursor\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment StatusFields on Status {\n    __typename\n    id\n    name\n    kind\n    color\n    position\n    isDefault\n    nextStatuses {\n      __typename\n      id\n    }\n  }\n"): (typeof documents)["\n  fragment StatusFields on Status {\n    __typename\n    id\n    name\n    kind\n    color\n    position\n    isDefault\n    nextStatuses {\n      __typename\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Statuses {\n    statuses {\n      ...StatusFields\n    }\n  }\n"): (typeof documents)["\n  query Statuses {\n    statuses {\n      ...StatusFields\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query TaskCounts($search: String) {\n    statusCounts(search: $search) {\n      __typename\n      statusId\n      count\n    }\n  }\n"): (typeof documents)["\n  query TaskCounts($search: String) {\n    statusCounts(search: $search) {\n      __typename\n      statusId\n      count\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ChangeTaskStatus($id: ID!, $statusId: ID!) {\n    changeTaskStatus(id: $id, statusId: $statusId) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ChangeTaskStatus($id: ID!, $statusId: ID!) {\n    changeTaskStatus(id: $id, statusId: $statusId) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateStatus($name: String!, $kind: StatusKind, $color: StatusColor) {\n    createStatus(name: $name, kind: $kind, color: $color) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateStatus($name: String!, $kind: StatusKind, $color: StatusColor) {\n    createStatus(name: $name, kind: $kind, color: $color) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateStatus(\n    $id: ID!\n    $name: String\n    $color: StatusColor\n    $kind: StatusKind\n    $isDefault: Boolean\n  ) {\n    updateStatus(id: $id, name: $name, color: $color, kind: $kind, isDefault: $isDefault) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateStatus(\n    $id: ID!\n    $name: String\n    $color: StatusColor\n    $kind: StatusKind\n    $isDefault: Boolean\n  ) {\n    updateStatus(id: $id, name: $name, color: $color, kind: $kind, isDefault: $isDefault) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReorderStatuses($ids: [ID!]!) {\n    reorderStatuses(ids: $ids) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ReorderStatuses($ids: [ID!]!) {\n    reorderStatuses(ids: $ids) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteStatus($id: ID!, $moveTasksTo: ID) {\n    deleteStatus(id: $id, moveTasksTo: $moveTasksTo) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      movedTaskCount\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteStatus($id: ID!, $moveTasksTo: ID) {\n    deleteStatus(id: $id, moveTasksTo: $moveTasksTo) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      movedTaskCount\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetStatusTransitions($id: ID!, $toStatusIds: [ID!]!) {\n    setStatusTransitions(id: $id, toStatusIds: $toStatusIds) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SetStatusTransitions($id: ID!, $toStatusIds: [ID!]!) {\n    setStatusTransitions(id: $id, toStatusIds: $toStatusIds) {\n      __typename\n      statuses {\n        ...StatusFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription StatusEvents {\n    statusEvents {\n      __typename\n      origin\n      statuses {\n        ...StatusFields\n      }\n    }\n  }\n"): (typeof documents)["\n  subscription StatusEvents {\n    statusEvents {\n      __typename\n      origin\n      statuses {\n        ...StatusFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateTask(\n    $title: String!\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    createTask(title: $title, description: $description, priority: $priority, dueOn: $dueOn) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateTask(\n    $title: String!\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    createTask(title: $title, description: $description, priority: $priority, dueOn: $dueOn) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateTask(\n    $id: ID!\n    $title: String\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    updateTask(\n      id: $id\n      title: $title\n      description: $description\n      priority: $priority\n      dueOn: $dueOn\n    ) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateTask(\n    $id: ID!\n    $title: String\n    $description: String\n    $priority: TaskPriority\n    $dueOn: ISO8601Date\n  ) {\n    updateTask(\n      id: $id\n      title: $title\n      description: $description\n      priority: $priority\n      dueOn: $dueOn\n    ) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteTask($id: ID!) {\n    completeTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CompleteTask($id: ID!) {\n    completeTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReopenTask($id: ID!) {\n    reopenTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation ReopenTask($id: ID!) {\n    reopenTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteTask($id: ID!) {\n    deleteTask(id: $id) {\n      __typename\n      task {\n        __typename\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation DeleteTask($id: ID!) {\n    deleteTask(id: $id) {\n      __typename\n      task {\n        __typename\n        id\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RestoreTask($id: ID!) {\n    restoreTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation RestoreTask($id: ID!) {\n    restoreTask(id: $id) {\n      __typename\n      task {\n        ...TaskFields\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdatePreferences($sortMode: SortMode!) {\n    updatePreferences(sortMode: $sortMode) {\n      __typename\n      user {\n        __typename\n        id\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdatePreferences($sortMode: SortMode!) {\n    updatePreferences(sortMode: $sortMode) {\n      __typename\n      user {\n        __typename\n        id\n        sortMode\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation MoveTask($id: ID!, $afterId: ID) {\n    moveTask(id: $id, afterId: $afterId) {\n      __typename\n      movedTasks {\n        __typename\n        id\n        position\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation MoveTask($id: ID!, $afterId: ID) {\n    moveTask(id: $id, afterId: $afterId) {\n      __typename\n      movedTasks {\n        __typename\n        id\n        position\n      }\n      errors {\n        path\n        message\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription TaskEvents {\n    taskEvents {\n      __typename\n      kind\n      afterId\n      origin\n      task {\n        ...TaskFields\n      }\n    }\n  }\n"): (typeof documents)["\n  subscription TaskEvents {\n    taskEvents {\n      __typename\n      kind\n      afterId\n      origin\n      task {\n        ...TaskFields\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription Events {\n    taskEvents {\n      kind\n    }\n  }\n"): (typeof documents)["\n  subscription Events {\n    taskEvents {\n      kind\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  subscription Other {\n    taskEvents {\n      kind\n    }\n  }\n"): (typeof documents)["\n  subscription Other {\n    taskEvents {\n      kind\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;