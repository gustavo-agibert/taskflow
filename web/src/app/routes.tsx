import { Navigate, type RouteObject } from 'react-router'
import { RedirectIfSignedIn, RequireAuth } from '@/features/auth/guards'
import { SignInPage } from '@/features/auth/SignInPage'
import { SignUpPage } from '@/features/auth/SignUpPage'
import { TasksPage } from '@/features/tasks/TasksPage'

export const routes: RouteObject[] = [
  { path: '/', element: <Navigate to="/tasks" replace /> },
  {
    element: <RedirectIfSignedIn />,
    children: [
      { path: '/sign-in', element: <SignInPage /> },
      { path: '/sign-up', element: <SignUpPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [{ path: '/tasks', element: <TasksPage /> }],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
