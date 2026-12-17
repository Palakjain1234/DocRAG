import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDocumentStore } from '@/stores/documentStore'
import api from '@/lib/axios'

export const useDocuments = () => {
  const { setDocuments } = useDocumentStore()
  return useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const r = await api.get('/api/v1/documents')
      setDocuments(r.data.data)
      return r.data.data
    }
  })
}

export const useUploadDocument = () => {
  const qc = useQueryClient()
  const { addDocument } = useDocumentStore()
  return useMutation({
    mutationFn: async (file) => {
      const form = new FormData()
      form.append('pdf', file)
      const r = await api.post('/api/v1/documents/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      return r.data.data
    },
    onSuccess: (doc) => {
      addDocument(doc)
      qc.invalidateQueries({ queryKey: ['documents'] })
    }
  })
}

export const useDeleteDocument = () => {
  const qc = useQueryClient()
  const { removeDocument } = useDocumentStore()
  return useMutation({
    mutationFn: async (id) => {
      await api.delete(`/api/v1/documents/${id}`)
      return id
    },
    onSuccess: (id) => {
      removeDocument(id)
      qc.invalidateQueries({ queryKey: ['documents'] })
    }
  })
}
