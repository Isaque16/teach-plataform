import { RouteObject } from 'react-router-dom'
import HomePage from '~/pages/HomePage.tsx'
import TeachersPage from '~/pages/TeachersPage.tsx'
import TeacherDetailPage from '~/pages/TeacherDetailPage.tsx'
import SignUpPage from '~/pages/SignUpPage.tsx'
import LoginPage from '~/pages/LoginPage.tsx'
import VerifyEmailPage from '~/pages/VerifyEmailPage.tsx'
import ProfilePage from '~/pages/ProfilePage.tsx'
import BookingsPage from '~/pages/BookingsPage.tsx'
import ProtectedRoute from './ProtectedRoute'

const PlansPage = () => (
  <div className="min-h-screen p-10">
    <h1 className="text-4xl font-bold">Plans</h1>
  </div>
)

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '/teachers',
    element: <TeachersPage />,
  },
  {
    path: '/teachers/:id',
    element: <TeacherDetailPage />,
  },
  {
    path: '/signup',
    element: <SignUpPage />,
  },
  {
    path: '/plans',
    element: <PlansPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/verify-email',
    element: <VerifyEmailPage />,
  },
  {
    path: '/profile',
    element: (
      <ProtectedRoute allowedRoles={['student', 'teacher']}>
        <ProfilePage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/student/bookings',
    element: (
      <ProtectedRoute allowedRoles={['student']}>
        <BookingsPage role="student" />
      </ProtectedRoute>
    ),
  },
  {
    path: '/teacher/bookings',
    element: (
      <ProtectedRoute allowedRoles={['teacher']}>
        <BookingsPage role="teacher" />
      </ProtectedRoute>
    ),
  },
]
