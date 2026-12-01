import { Navigate, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'

import { useAuth } from '~/features/auth/AuthContext'
import StudentProfilePage from '~/pages/StudentProfilePage'
import TeacherProfilePage from '~/pages/TeacherProfilePage'

export default function ProfilePage() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <p className="flex items-center gap-3 text-dark-blue" role="status">
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          Checking your session…
        </p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (user.role === 'student') return <StudentProfilePage user={user} />
  if (user.role === 'teacher') return <TeacherProfilePage user={user} />

  return (
    <main className="min-h-[60vh] px-4 py-16 text-center">
      <h1 className="font-title text-3xl text-dark-blue">
        Profile unavailable
      </h1>
      <p className="mt-3 text-blue-gray">
        Profile pages are available for student and teacher accounts.
      </p>
    </main>
  )
}
