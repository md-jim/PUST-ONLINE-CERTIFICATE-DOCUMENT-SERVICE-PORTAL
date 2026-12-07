
import { apiFetch } from '../api/client'
import { invalidateCache } from '../api/store'
import { collectIssues } from '../validation/applicationSchemas'

export const submissionService = {
  async submit(studentId, values) {
    // Validate application data
    const { data, issues } = collectIssues(values)

    if (!data) {
      throw new Error(
        issues[0]?.message ?? 'The application is incomplete.'
      )
    }

    // Exactly one document per application
    if (!Array.isArray(data.items) || data.items.length !== 1) {
      throw new Error(
        'Please select exactly one document service.'
      )
    }

    if (Number(data.items[0].quantity) !== 1) {
      throw new Error(
        'Only one document is allowed per application.'
      )
    }

    // Validate payment information
    const payment = values.payment

    if (payment?.paymentMethod !== 'bkash') {
      throw new Error('Please select bKash as your payment method.')
    }

    const transactionId = payment.transactionId?.trim()

    if (!transactionId) {
      throw new Error('Please enter your bKash Transaction ID.')
    }

    if (transactionId.length < 5 || transactionId.length > 120) {
      throw new Error('Please enter a valid bKash Transaction ID.')
    }

    // Submit application
    const app = await apiFetch('/applications', {
      method: 'POST',
      body: {
        personal: data.personal,
        academic: data.academic,
        items: data.items,
        files: data.files,
        declaration: data.declaration,

        // Matches Backend CreateApplicationInput
        paymentTransactionId: transactionId,
      },
    })

    // Clear related cached data
    invalidateCache(
      'apps:',
      'app:',
      `draft:${studentId}`,
      'notifications:',
      'audit:',
      'reports:'
    )

    return app
  },
}
