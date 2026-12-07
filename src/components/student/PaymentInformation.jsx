
import { useState } from 'react'
import {
  Smartphone,
  CreditCard,
  CheckCircle,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react'

export default function PaymentInformation({
  amount = null,
  bkashNumber = '01744123456',
  transactionId = '',
  onTransactionIdChange = () => {},
}) {
  const [copied, setCopied] = useState(false)

  const formattedAmount =
    amount !== null && amount !== undefined && Number.isFinite(Number(amount))
      ? Number(amount).toLocaleString('en-BD')
      : null

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(bkashNumber)
      setCopied(true)

      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold">
          Payment Information
        </h2>

        <p className="mt-1 text-sm text-muted">
          Send the exact document fee through bKash and provide your
          Transaction ID.
        </p>
      </div>

      {/* Payment Amount */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <p className="text-sm text-muted">
          Total Payable Amount
        </p>

        {formattedAmount !== null ? (
          <h3 className="mt-2 text-3xl font-bold text-brand-800">
            ৳{formattedAmount}
          </h3>
        ) : (
          <div className="mt-3 flex items-center gap-2 text-sm text-danger">
            <AlertCircle className="h-5 w-5" />
            Document fee is not available.
          </div>
        )}

        <p className="mt-2 text-xs text-muted">
          Amount is calculated from the selected document service.
        </p>
      </div>

      {/* bKash Instructions */}
      <div className="rounded-lg border border-pink-200 bg-pink-50 p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white p-3">
            <Smartphone className="h-6 w-6 text-pink-600" />
          </div>

          <div>
            <h3 className="font-semibold text-pink-800">
              Pay with bKash
            </h3>

            <p className="text-sm text-pink-700">
              Use Send Money to make your payment.
            </p>
          </div>
        </div>

        {/* bKash Number */}
        <div className="mt-5 rounded-lg bg-white p-4">
          <p className="text-sm text-muted">
            bKash Number
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xl font-bold text-gray-900">
              {bkashNumber}
            </span>

            <button
              type="button"
              onClick={copyNumber}
              disabled={!bkashNumber}
              className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-green-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Number
                </>
              )}
            </button>
          </div>
        </div>

        {/* Payment Steps */}
        <div className="mt-5">
          <h4 className="mb-3 font-semibold text-pink-900">
            How to Pay
          </h4>

          <ol className="list-decimal space-y-2 pl-5 text-sm text-pink-900">
            <li>Open your bKash app.</li>
            <li>Select Send Money.</li>
            <li>Enter the bKash number shown above.</li>
            <li>
              Enter the exact payable amount:
              <strong>
                {formattedAmount !== null
                  ? ` ৳${formattedAmount}`
                  : ' Fee unavailable'}
              </strong>
            </li>
            <li>Confirm the transaction.</li>
            <li>Copy the Transaction ID from the confirmation message.</li>
            <li>Enter the Transaction ID in the field below.</li>
          </ol>
        </div>
      </div>

      {/* Transaction ID */}
      <div className="space-y-2">
        <label
          htmlFor="transaction-id"
          className="block text-sm font-medium"
        >
          bKash Transaction ID
          <span className="ml-1 text-red-600">*</span>
        </label>

        <div className="relative">
          <CreditCard className="absolute left-3 top-3 h-5 w-5 text-muted" />

          <input
            id="transaction-id"
            type="text"
            value={transactionId}
            onChange={(e) =>
              onTransactionIdChange(e.target.value.trimStart())
            }
            placeholder="Enter your Transaction ID"
            required
            minLength={5}
            maxLength={120}
            autoComplete="off"
            disabled={amount === null || amount === undefined}
            className="field-input w-full pl-10"
          />
        </div>

        <p className="text-xs text-muted">
          Enter the Transaction ID you received after completing
          your bKash Send Money transaction.
        </p>
      </div>

      {/* Verification Notice */}
      <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

        <div>
          <h4 className="font-semibold text-amber-900">
            Manual Payment Verification
          </h4>

          <p className="mt-1 text-sm text-amber-900">
            Your payment status will remain Pending after submission.
            An authorized Accounts Officer will manually verify your
            Transaction ID and update the payment status.
          </p>
        </div>
      </div>
    </div>
  )
}
