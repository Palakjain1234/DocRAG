import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export default function AuthGuard({ children }) {
  const { user, isLoading } = useAuthStore()
  if (isLoading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>
  if (!user) return <Navigate to="/" replace />
  return children
}
