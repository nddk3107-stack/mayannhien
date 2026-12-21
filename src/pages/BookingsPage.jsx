import React, { useState } from 'react'
import {
  CheckCircle2,
  Cloud,
  FileDown,
  Loader2,
  Phone,
  QrCode,
  ReceiptText,
  Share2,
  X,
} from 'lucide-react'
import { formatCurrency } from '../data/constants.js'
import { PageHero } from '../components/SharedUI.jsx'
import { API_BASE } from '../services/api.js'

export default function BookingsPage({ bookings, onCancel, onExplore, notify, onOpenSepay, contactInfo }) {
  const [downloadingCode, setDownloadingCode] = useState(null)
  const [cancellingCode, setCancellingCode] = useState(null)
  const [refundNoticeBooking, setRefundNoticeBooking] = useState(null)

  const phones = Array.isArray(contactInfo?.phones) && contactInfo.phones.length > 0
    ? contactInfo.phones
    : [{ id: 'p1', number: '1900 1833' }, { id: 'p2', number: '0888 131 067' }]
  const hotlineDisplay = phones.map((p) => p.number).join(' · ')
  const primaryTel = String(phones[0]?.number || '19001833').replace(/\s+/g, '')
  const fbSocial = (contactInfo?.socials || []).find((s) => /facebook/i.test(s.label || '')) || {
    label: 'Mây An Nhiên Hotel',
    url: 'https://www.facebook.com',
  }
  const fbHref = fbSocial.url && fbSocial.url.startsWith('http') ? fbSocial.url : 'https://www.facebook.com'

  const handleDownloadEticket = async (booking) => {
    try {
      setDownloadingCode(booking.code)
      const res = await fetch(`${API_BASE}/api/bookings/${booking.id}/eticket`, {
        headers: {
          'X-Requested-With': 'fetch',
        },
        credentials: 'same-origin',
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Không thể tải phiếu đặt phòng.')
      }
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `MayAnNhien-ETicket-${booking.code}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      if (notify) notify(err.message || 'Lỗi khi tải phiếu đặt phòng.')
      else alert(err.message || 'Lỗi khi tải phiếu đặt phòng.')
    } finally {
      setDownloadingCode(null)
    }
  }

  const handleCancelBooking = async (booking) => {
    if (!booking?.code || cancellingCode) return
    const isPaid = booking.payment_status === 'paid' || booking.status === 'Đã thanh toán'
    const msg = isPaid
      ? `Đơn ${booking.code} đã thanh toán thành công. Bạn có chắc muốn hủy đặt phòng này không?`
      : `Bạn có chắc muốn hủy đặt phòng ${booking.code} không?`
    if (!window.confirm(msg)) return

    setCancellingCode(booking.code)
    try {
      const updated = await onCancel?.(booking.code)
      if (updated) {
        setRefundNoticeBooking({
          ...booking,
          ...(typeof updated === 'object' ? updated : {}),
          wasPaid: isPaid,
        })
      }
    } finally {
      setCancellingCode(null)
    }
  }

  return (
    <section className="page container bookings-page">
      <PageHero
        icon={<ReceiptText size={28} strokeWidth={1.8} />}
        title="Đặt phòng của tôi"
        text="Theo dõi các đơn đặt phòng khách sạn tại Mây An Nhiên Hotel."
      />

      {refundNoticeBooking && (
        <div
          className="login-overlay"
          role="presentation"
          onClick={() => setRefundNoticeBooking(null)}
          style={{ zIndex: 1300 }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Thông báo hủy đặt phòng & hoàn tiền"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-surface, #fff)',
              color: 'var(--text-primary, #1e293b)',
              width: 'min(480px, 94vw)',
              borderRadius: 14,
              padding: 24,
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
              position: 'relative',
              textAlign: 'center',
            }}
          >
            <button
              type="button"
              onClick={() => setRefundNoticeBooking(null)}
              aria-label="Đóng"
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                border: 0,
                background: '#f1f5f9',
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#334155',
              }}
            >
              <X size={16} />
            </button>

            <div style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'rgba(46, 193, 172, 0.14)',
              color: '#0f766e',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
            }}>
              <CheckCircle2 size={30} />
            </div>

            <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>Hủy đặt phòng thành công!</h2>
            <p style={{ margin: '0 0 14px', fontSize: 14.5, color: 'var(--text-muted, #475569)', lineHeight: 1.6 }}>
              Đơn đặt phòng <b>{refundNoticeBooking.code}</b> đã được hủy.
              {' '}Vui lòng <b>liên hệ qua Facebook hoặc Hotline</b> bên dưới để được hỗ trợ hoàn tiền nhanh nhất:
            </p>

            <div style={{
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              borderRadius: 10,
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              marginBottom: 18,
              textAlign: 'left',
            }}>
              <a
                href={`tel:${primaryTel}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  color: '#0f766e',
                  fontWeight: 700,
                  textDecoration: 'none',
                  fontSize: 14.5,
                }}
              >
                <Phone size={17} /> Hotline 24/7: {hotlineDisplay}
              </a>
              <a
                href={fbHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  color: '#1d4ed8',
                  fontWeight: 700,
                  textDecoration: 'none',
                  fontSize: 14.5,
                }}
              >
                <Share2 size={17} /> Facebook: {fbSocial.label || 'Mây An Nhiên Hotel'}
              </a>
            </div>

            <button
              type="button"
              className="vh-btn-teal"
              style={{ width: '100%', minHeight: 42 }}
              onClick={() => setRefundNoticeBooking(null)}
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="empty-bookings">
          <span><Cloud size={36} strokeWidth={1.8} /></span>
          <h2>Bạn chưa có đơn đặt phòng nào</h2>
          <p>Hãy chọn hạng phòng yêu thích để bắt đầu kỳ nghỉ an nhiên.</p>
          <button onClick={() => onExplore?.()}>Khám phá phòng ngay</button>
        </div>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => {
            const isPaid = booking.payment_status === 'paid' || booking.status === 'Đã thanh toán'
            const isRefundPending = booking.status === 'Đã hủy' && booking.payment_status === 'refund_pending'
            return (
              <article key={booking.code} className="booking-card">
                <div>
                  <span className={`status-pill ${booking.status === 'Đã hủy' ? 'cancelled' : isPaid ? 'paid' : booking.status === 'Chờ thanh toán' ? 'pending' : ''}`}>
                    {booking.status === 'checked_in' ? 'Đã check-in' : booking.status}
                  </span>
                  <h3>{booking.title}</h3>
                  <p>{booking.serviceName} · {booking.passengers} khách · Mã {booking.code}</p>
                  {booking.roomName && (
                    <p className="booking-room">
                      Phòng: {booking.roomName} · {booking.nights} đêm · {booking.roomsCount} phòng · {booking.adults} người lớn{booking.children > 0 ? `, ${booking.children} trẻ em` : ''}
                    </p>
                  )}
                  <p>Người đặt: {booking.traveler?.name} · {booking.traveler?.phone}</p>
                  {booking.dates && (
                    <p className="booking-route">
                      Lịch trình: {booking.destination || '—'} · {booking.dates.depart}
                      {booking.dates.ret ? ` - ${booking.dates.ret}` : ''} · {booking.tripType || 'Lưu trú'}
                    </p>
                  )}
                  <small>Ngày tạo: {booking.createdAt} · Mã ưu đãi: {booking.promo}{booking.paymentMethod ? ` · Thanh toán: ${booking.paymentMethod}` : ''}</small>
                  {isRefundPending && (
                    <p style={{
                      margin: '8px 0 0',
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: '#fffbeb',
                      border: '1px solid #fcd34d',
                      color: '#92400e',
                      fontSize: 13,
                    }}>
                      Đơn đã thanh toán đã được hủy. Vui lòng liên hệ <b>Facebook ({fbSocial.label || 'Mây An Nhiên Hotel'})</b> hoặc <b>Hotline {hotlineDisplay}</b> để được hoàn tiền.
                    </p>
                  )}
                </div>
                <div className="booking-actions">
                  <strong>{formatCurrency(booking.total)}</strong>
                  {booking.status !== 'Đã hủy' && !isPaid && (
                    <button
                      type="button"
                      className="sepay-pay-now-btn"
                      onClick={() => onOpenSepay?.(booking)}
                      title="Mở cổng thanh toán SePay VietQR"
                    >
                      <QrCode size={14} strokeWidth={2} /> Thanh toán VietQR
                    </button>
                  )}
                  {booking.status !== 'Đã hủy' && (
                    <a
                      role="button"
                      tabIndex={0}
                      className="eticket-btn"
                      style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                      onClick={(e) => {
                        e.preventDefault()
                        if (!downloadingCode) handleDownloadEticket(booking)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (!downloadingCode) handleDownloadEticket(booking)
                        }
                      }}
                      title="Tải phiếu đặt phòng PDF kèm mã QR check-in"
                    >
                      {downloadingCode === booking.code ? (
                        <><Loader2 size={15} strokeWidth={1.8} /> Đang tạo PDF...</>
                      ) : (
                        <><FileDown size={15} strokeWidth={1.8} /> Phiếu đặt phòng (PDF)</>
                      )}
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={booking.status === 'Đã hủy' || cancellingCode === booking.code}
                    onClick={() => handleCancelBooking(booking)}
                  >
                    {booking.status === 'Đã hủy'
                      ? 'Đã hủy'
                      : cancellingCode === booking.code
                        ? 'Đang hủy...'
                        : 'Hủy đặt phòng'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
