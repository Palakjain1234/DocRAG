import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import api from '@/lib/axios'

export const useAuthInit = () => {
  const { setUser, setLoading } = useAuthStore()
  useEffect(() => {
    api.get('/api/v1/auth/me')
      .then(r => { setUser(r.data.data); setLoading(false); })
      .catch(() => { setUser(null); setLoading(false); })
  }, [])
}

export const useLogout = () => {
  const { logout } = useAuthStore()
  return async () => {
    await api.post('/api/v1/auth/logout')
    logout()
  }
}
