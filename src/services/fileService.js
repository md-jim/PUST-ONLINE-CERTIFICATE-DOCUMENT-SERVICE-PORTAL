import { apiFetch, getAccessToken } from '../api/client'

export const fileService = {
  async upload(file, kind = '') {
    const fd = new FormData()
    fd.append('file', file)
    if (kind) fd.append('kind', kind)
    return apiFetch('/files', { method: 'POST', body: fd, isFormData: true })
  },

  async download(id, filename = 'document') {
    const token = getAccessToken()
    const res = await fetch(`/api/v1/files/${encodeURIComponent(id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    })
    if (!res.ok) throw new Error('Could not download file.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  },
}
