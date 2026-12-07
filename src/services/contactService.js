import { apiFetch } from '../api/client'

export const contactService = {
  async submit(values) {
    return apiFetch('/contact-messages', { method: 'POST', body: values })
  },
}
