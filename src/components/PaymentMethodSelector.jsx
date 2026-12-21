// src/components/PaymentMethodSelector.jsx — Chỉ giữ phương thức thanh toán SePay VietQR (Tự động 24/7).
import { Check } from 'lucide-react'

export const PAYMENT_METHODS = [
  {
    id: 'sepay',
    label: 'Chuyển khoản SePay VietQR (Tự động 24/7)',
    badge: 'VietQR / SePay',
    desc: 'Quét QR mọi ngân hàng, tự động xác nhận tức thì',
    color: 'sepay',
  },
]

export function PaymentMethodSelector({
  method = 'sepay',
  setMethod,
}) {
  return (
    <div className="payment-selector-wrap">
      <div className="pay-methods pay-methods-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
        {PAYMENT_METHODS.map((entry) => (
          <button
            type="button"
            key={entry.id}
            className={`pay-method-card pay-${entry.color} ${method === entry.id || PAYMENT_METHODS.length === 1 ? 'active' : ''}`}
            onClick={() => setMethod?.(entry.id)}
          >
            <span className={`pay-brand-pill pill-${entry.color}`}>{entry.badge}</span>
            <strong className="pay-method-title">{entry.label}</strong>
            <small className="pay-method-desc">{entry.desc}</small>
            <span className="pay-check-dot" aria-hidden="true">
              <Check size={14} strokeWidth={1.8} />
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default PaymentMethodSelector
