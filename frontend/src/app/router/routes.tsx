import { RouteObject } from 'react-router-dom'
import HomePage from '~/pages/HomePage.tsx'
import TeachersPage from '~/pages/TeachersPage.tsx'
import SignUpPage from '~/pages/SignUpPage.tsx'

const PlansPage = () => (
  <div className="min-h-screen p-10"><h1 className="text-4xl font-bold">Plans</h1></div>
)

const LoginPage = () => (
  <div className="min-h-screen p-10"><h1 className="text-4xl font-bold">Sign In</h1></div>
)

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <HomePage />
  },
  {
    path: '/teachers',
    element: <TeachersPage />
  },
  {
    path: '/signup',
    element: <SignUpPage />
  },
  {
    path: '/plans',
    element: <PlansPage />
  },
  {
    path: '/login',
    element: <LoginPage />
  }
]