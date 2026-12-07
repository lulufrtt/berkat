import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { PageLoader } from '../ui/Spinner'
import type { UserRole } from '../../lib/types'

/** Route guard: requires auth, and optionally a specific role. */
export function ProtectedRoute({
  children,
  role,
}: {
  children: ReactNode
  role?: UserRole
}) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/login" state={{ from: location }} replace />
  if (role && profile?.role !== role) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}
