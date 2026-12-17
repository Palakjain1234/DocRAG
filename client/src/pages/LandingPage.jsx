import { useAuthStore } from '@/stores/authStore'
import { Navigate } from 'react-router-dom'

export default function LandingPage() {
  const { user, isLoading } = useAuthStore()
  if (isLoading) return null
  if (user) return <Navigate to="/dashboard" replace />
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-background to-secondary/20">
      <div className="text-center space-y-6 max-w-md p-8">
        <h1 className="text-4xl font-bold tracking-tight">DOCRag</h1>
        <p className="text-muted-foreground text-lg">Chat with your PDF documents using AI-powered retrieval</p>
        <a
          href={`${import.meta.env.VITE_API_URL}/api/v1/auth/google`}
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          Sign in with Google
        </a>
      </div>
    </div>
  )
}
