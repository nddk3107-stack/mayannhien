// src/pages/HotelCheckoutPage.jsx — Trang XÁC NHẬN ĐẶT PHÒNG (Đúng bố cục 2 cột mẫu Vinh Hotel)
import React, { useState, useEffect, useRef } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Check,
  Clock,
  MapPin,
  Maximize2,
  Star,
  Users,
} from 'lucide-react'
import { todayISO, defaultReturn, nightsBetween, formatCurrency, PHONE_RE, EMAIL_RE } from '../data/constants.js'
import { RoomGallery, AmenityGroups } from './RoomsPage.jsx'
import PaymentMethodSelector, { PAYMENT_METHODS } from '../components/PaymentMethodSelector.jsx'
import SavedPassengerQuickPicker from '../components/SavedPassengerQuickPicker.jsx'
import HotelReviews from '../components/HotelReviews.jsx'
import { apiFetch } from '../services/api.js'

export function useHotelStay({ hotel, room, dates, session, traveler, onInvalid, onRequireLogin, onPay }) {
  const firstCheckin = dates?.depart >= todayISO ? dates.depart : todayISO
  const [checkin, setCheckin] = useState(firstCheckin)
  const [checkout, setCheckout] = useState(() => (dates?.ret && dates.ret > firstCheckin ? dates.ret : defaultReturn))
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)
  const [roomsCount, setRoomsCount] = useState(1)
  const [address, setAddress] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [voucherInput, setVoucherInput] = useState('')
  const [voucher, setVoucher] = useState({ status: 'idle' })
  const [method, setMethod] = useState('sepay')
  const [paying, setPaying] = useState(false)
  const payTimer = useRef(null)
  const payingRef = useRef(false)
  const payIdemRef = useRef(null)

  useEffect(() => () => window.clearTimeout(payTimer.current), [])

  const nights = nightsBetween(checkin, checkout)
  const subtotal = nights >= 1 ? (room?.price || 0) * nights * roomsCount : 0

  let dateError = ''
  if (!checkin || checkin < todayISO) dateError = 'Ngày nhận phòng phải từ hôm nay trở về sau.'
  else if (!checkout || nights < 1) dateError = 'Ngày trả phòng phải sau ngày nhận phòng.'
  else if (nights > 30) dateError = 'Thời gian lưu trú tối đa 30 đêm.'

  const maxAdults = (room?.maxAdults || 2) * roomsCount
  const maxChildren = (room?.maxChildren || 0) * roomsCount
  const totalGuests = adults + children
  let capacityError = ''
  if (adults > maxAdults) capacityError = `Tối đa ${maxAdults} người lớn cho ${roomsCount} phòng (${room?.maxAdults}/phòng).`
  else if (children > maxChildren) capacityError = `Tối đa ${maxChildren} trẻ em cho ${roomsCount} phòng.`
  else if (totalGuests < 1 || totalGuests > 9) capacityError = 'Tổng số khách phải từ 1 đến 9.'

  const applied = voucher.status === 'applied' ? voucher.data : null
  const discount = applied ? applied.discount : 0
  const total = Math.max(subtotal - discount, 0)
  const methodLabel = PAYMENT_METHODS.find((entry) => entry.id === method)?.label || PAYMENT_METHODS[0].label

  useEffect(() => {
    if (subtotal <= 0 || voucher.status !== 'applied') return undefined
    let active = true
    apiFetch('/api/promos/validate', {
      method: 'POST',
      body: { code: voucher.data.code, serviceType: 'hotel', amount: subtotal },
    }).then((res) => {
      if (!active) return
      if (res.networkError) return
      if (!res.ok) {
        setVoucher({ status: 'idle' })
        onInvalid(`Mã voucher không còn hợp lệ: ${res.data?.error || 'kiểm tra lại điều kiện.'}`)
        return
      }
      setVoucher({
        status: 'applied',
        data: {
          code: res.data.voucher.code, description: res.data.voucher.description,
          rate: res.data.voucher.rate, discount: res.data.discount, total: res.data.total,
        },
      })
    })
    return () => { active = false }
  }, [subtotal]) // eslint-disable-line react-hooks/exhaustive-deps

  const applyVoucher = async () => {
    const code = voucherInput.trim()
    if (code.length < 2) {
      setVoucher({ status: 'error', error: 'Vui lòng nhập mã voucher.' })
      return
    }
    if (subtotal <= 0) {
      setVoucher({ status: 'error', error: 'Thông tin lưu trú chưa hợp lệ để áp dụng voucher.' })
      return
    }
    setVoucher({ status: 'checking' })
    const res = await apiFetch('/api/promos/validate', {
      method: 'POST',
      body: { code, serviceType: 'hotel', amount: subtotal },
    })
    if (res.networkError) {
      setVoucher({ status: 'error', error: 'Không kết nối được máy chủ. Vui lòng thử lại.' })
      return
    }
    if (!res.ok) {
      setVoucher({ status: 'error', error: res.data?.error || 'Mã voucher không hợp lệ.' })
      return
    }
    setVoucher({
      status: 'applied',
      data: {
        code: res.data.voucher.code, description: res.data.voucher.description,
        rate: res.data.voucher.rate, discount: res.data.discount, total: res.data.total,
      },
    })
  }

  const clearVoucher = () => {
    setVoucher({ status: 'idle' })
    setVoucherInput('')
  }

  const validateTraveler = () => {
    const errs = {}
    if (!traveler.name || traveler.name.trim().length < 2) errs.name = 'Vui lòng nhập họ tên (tối thiểu 2 ký tự).'
    if (!traveler.phone || !PHONE_RE.test(traveler.phone.replace(/\s/g, ''))) errs.phone = 'Số điện thoại chưa hợp lệ.'
    if (!traveler.email || !EMAIL_RE.test(traveler.email.trim())) errs.email = 'Email chưa hợp lệ.'
    setFieldErrors(errs)
    return errs
  }

  const handlePayment = () => {
    if (paying || payingRef.current) return
    if (!session) { onRequireLogin(); return }
    if (dateError) { onInvalid(dateError); return }
    if (capacityError) { onInvalid(capacityError); return }
    if (Object.keys(validateTraveler()).length > 0) {
      onInvalid('Vui lòng kiểm tra lại thông tin khách lưu trú.')
      return
    }

    payingRef.current = true
    setPaying(true)
    window.clearTimeout(payTimer.current)
    if (!payIdemRef.current) {
      payIdemRef.current = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
    }
    const idempotencyKey = payIdemRef.current
    const appliedVoucher = voucher.status === 'applied' ? voucher.data : null

    payTimer.current = window.setTimeout(async () => {
      const res = await apiFetch('/api/bookings', {
        method: 'POST',
        body: {
          serviceType: 'hotel',
          itemId: hotel.id,
          passengers: totalGuests,
          traveler: {
            name: traveler.name.trim(),
            phone: traveler.phone.trim(),
            email: traveler.email.trim(),
          },
          promoCode: appliedVoucher ? appliedVoucher.code : null,
          strictVoucher: Boolean(appliedVoucher),
          paymentMethod: methodLabel,
          destination: hotel.location,
          tripType: 'Lưu trú',
          dates: { depart: checkin, ret: checkout },
          room: { roomId: room.id, roomsCount, adults, children },
          idempotencyKey,
        },
      })
      if (!res.ok) {
        payingRef.current = false
        payIdemRef.current = null
        setPaying(false)
        if (appliedVoucher && res.status === 409) setVoucher({ status: 'idle' })
        onInvalid(res.networkError
          ? 'Không kết nối được máy chủ. Vui lòng thử lại.'
          : (res.data?.error || 'Tạo đơn hàng thất bại. Vui lòng thử lại.'))
        return
      }
      payIdemRef.current = null
      onPay(res.data.booking)
    }, 500)
  }

  return {
    checkin, setCheckin, checkout, setCheckout,
    adults, setAdults, children, setChildren, roomsCount, setRoomsCount,
    address, setAddress,
    fieldErrors, validateTraveler,
    voucherInput, setVoucherInput, voucher, applyVoucher, clearVoucher,
    method, setMethod, methodLabel, paying, handlePayment,
    nights, dateError, capacityError, maxAdults, maxChildren, totalGuests,
    subtotal, discount, total,
  }
}

export default function HotelCheckoutPage({
  selection,
  dates,
  session,
  traveler,
  setTraveler,
  onBack,
  onHome,
  onInvalid,
  onRequireLogin,
  onPay,
}) {
  const { hotel, room } = selection || {}
  const stay = useHotelStay({ hotel, room, dates, session, traveler, onInvalid, onRequireLogin, onPay })
  const {
    checkin, setCheckin, checkout, setCheckout,
    adults, setAdults, children, setChildren, roomsCount, setRoomsCount,
    address, setAddress,
    fieldErrors, voucherInput, setVoucherInput, voucher, applyVoucher, clearVoucher,
    method, setMethod, paying, handlePayment,
    nights, dateError, capacityError, maxAdults, maxChildren,
    discount, total,
  } = stay

  const [showAmenities, setShowAmenities] = useState(false)
  const adultOptions = Array.from({ length: Math.max(maxAdults, 1) }, (_, i) => i + 1).filter((n) => n <= 9)
  const childOptions = Array.from({ length: maxChildren + 1 }, (_, i) => i).filter((n) => n <= 9)
  const safeNights = Math.max(nights, 0)
  const availableCount = Math.max(1, Number(room?.quantity || 5))

  if (!hotel || !room) {
    return (
      <section className="vh-container" style={{ paddingTop: 32 }}>
        <button type="button" className="back-btn" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={1.8} /> Quay Lại
        </button>
        <p style={{ color: 'var(--text-muted)' }}>Không có thông tin phòng được chọn.</p>
      </section>
    )
  }

  return (
    <section className="vh-container" style={{ paddingTop: 4 }}>
      {/* Tiêu đề & Breadcrumb chuẩn ảnh mẫu */}
      <div className="vh-page-header">
        <h1>XÁC NHẬN ĐẶT PHÒNG</h1>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => (onHome ? onHome() : onBack())}>TRANG CHỦ</button>
          <span>&gt;</span>
          <button type="button" onClick={onBack}>PHÒNG</button>
          <span>&gt;</span>
          <span className="current">XÁC NHẬN</span>
        </nav>
      </div>

      {/* Bố cục 2 cột chuẩn ảnh mẫu: Trái (Ảnh phòng + Tên + Giá) · Phải (CHI TIẾT PHÒNG ĐẶT) */}
      <div className="vh-confirm-grid">
        {/* CỘT TRÁI: THẺ ẢNH & THÔNG TIN PHÒNG */}
        <div className="vh-confirm-left-card">
          <div className="vh-confirm-photo">
            <RoomGallery hotel={hotel} room={room} />
          </div>

          <h2 className="vh-confirm-room-title">{room.name}</h2>
          <p className="vh-confirm-room-price">
            {new Intl.NumberFormat('vi-VN').format(room.price)} vnđ <span style={{ fontSize: 13.5, fontWeight: 400, color: 'var(--text-muted)' }}>/ đêm</span>
          </p>

          <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <MapPin size={14} color="#2ec1ac" />
            <span>{hotel.name} · {hotel.location}</span>
            <span className="vh-stars" style={{ marginLeft: 'auto' }}>
              {Array.from({ length: Number(hotel.stars) || 5 }).map((_, idx) => (
                <Star key={idx} size={13} fill="#f59e0b" color="#f59e0b" />
              ))}
              <span className="vh-stars-score">{hotel.rating}/10</span>
            </span>
          </p>

          <div className="vh-pills" style={{ marginBottom: 14 }}>
            <span className="vh-pill"><BedDouble size={13} /> {room.bedType}</span>
            {room.sizeSqm ? <span className="vh-pill"><Maximize2 size={13} /> {room.sizeSqm} m²</span> : null}
            <span className="vh-pill"><Users size={13} /> Tối đa {room.maxAdults} người lớn{room.maxChildren > 0 ? ` + ${room.maxChildren} trẻ em` : ''}</span>
            <span className="vh-pill"><Clock size={13} /> {room.checkinTime} - {room.checkoutTime}</span>
            {room.breakfast && <span className="badge ok">Bữa sáng</span>}
            {room.freeCancellation && <span className="badge ok">Miễn phí hủy</span>}
          </div>

          <button
            type="button"
            className="vh-btn-outline"
            style={{ fontSize: 13, padding: '6px 12px' }}
            onClick={() => setShowAmenities((v) => !v)}
          >
            {showAmenities ? 'Ẩn tiện nghi phòng' : 'Xem chi tiết tiện nghi trong phòng'}
          </button>

          {showAmenities && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <AmenityGroups amenities={room.amenities} />
            </div>
          )}
        </div>

        {/* CỘT PHẢI: CHI TIẾT PHÒNG ĐẶT */}
        <div className="vh-confirm-right-card">
          <h2>CHI TIẾT PHÒNG ĐẶT</h2>

          <SavedPassengerQuickPicker
            session={session}
            onSelect={(p) => {
              setTraveler((prev) => ({
                ...prev,
                name: p.full_name || prev.name,
                phone: p.phone || prev.phone,
              }))
            }}
          />

          {/* Tên + Số Điện Thoại */}
          <div className="vh-form-row-2">
            <div className="vh-field">
              <label htmlFor="vh-book-name">Tên</label>
              <input
                id="vh-book-name"
                value={traveler.name}
                maxLength={60}
                autoComplete="name"
                placeholder="Nguyễn Quang Huy"
                onChange={(e) => setTraveler({ ...traveler, name: e.target.value })}
              />
              {fieldErrors.name && <em className="field-error">{fieldErrors.name}</em>}
            </div>

            <div className="vh-field">
              <label htmlFor="vh-book-phone">Số Điện Thoại</label>
              <input
                id="vh-book-phone"
                value={traveler.phone}
                maxLength={15}
                inputMode="tel"
                autoComplete="tel"
                placeholder="0888131067"
                onChange={(e) => setTraveler({ ...traveler, phone: e.target.value })}
              />
              {fieldErrors.phone && <em className="field-error">{fieldErrors.phone}</em>}
            </div>
          </div>

          {/* Email */}
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-book-email">Email nhận xác nhận</label>
              <input
                id="vh-book-email"
                type="email"
                value={traveler.email}
                maxLength={80}
                autoComplete="email"
                placeholder="khachhang@email.com"
                onChange={(e) => setTraveler({ ...traveler, email: e.target.value })}
              />
              {fieldErrors.email && <em className="field-error">{fieldErrors.email}</em>}
            </div>
          </div>

          {/* Địa Chỉ */}
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-book-address">Địa Chỉ</label>
              <textarea
                id="vh-book-address"
                rows={2}
                value={address}
                maxLength={160}
                placeholder="VD: Quận Hải Châu - TP. Đà Nẵng"
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          {/* Ngày Nhận Phòng + Ngày Trả Phòng */}
          <div className="vh-form-row-2">
            <div className="vh-field">
              <label htmlFor="vh-book-checkin">Ngày Nhận Phòng</label>
              <input
                id="vh-book-checkin"
                type="date"
                min={todayISO}
                value={checkin}
                onChange={(e) => setCheckin(e.target.value)}
              />
            </div>

            <div className="vh-field">
              <label htmlFor="vh-book-checkout">Ngày Trả Phòng</label>
              <input
                id="vh-book-checkout"
                type="date"
                min={checkin || todayISO}
                value={checkout}
                onChange={(e) => setCheckout(e.target.value)}
              />
            </div>
          </div>

          {/* Số phòng, Người lớn, Trẻ em */}
          <div className="vh-form-row-3">
            <div className="vh-field">
              <label htmlFor="vh-book-rooms">Số Phòng</label>
              <select id="vh-book-rooms" value={roomsCount} onChange={(e) => setRoomsCount(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} phòng</option>)}
              </select>
            </div>
            <div className="vh-field">
              <label htmlFor="vh-book-adults">Người Lớn</label>
              <select id="vh-book-adults" value={adults} onChange={(e) => setAdults(Number(e.target.value))}>
                {adultOptions.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="vh-field">
              <label htmlFor="vh-book-children">Trẻ Em</label>
              <select id="vh-book-children" value={children} onChange={(e) => setChildren(Number(e.target.value))}>
                {childOptions.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>

          {dateError && (
            <p className="field-error" role="alert" style={{ marginBottom: 10 }}>
              <AlertCircle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {dateError}
            </p>
          )}
          {capacityError && (
            <p className="field-error" role="alert" style={{ marginBottom: 10 }}>
              <AlertCircle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {capacityError}
            </p>
          )}

          {/* Mã giảm giá */}
          <div className="vh-form-row-1" style={{ marginTop: 6 }}>
            <div className="vh-field">
              <label htmlFor="vh-book-voucher">Mã Ưu Đãi / Voucher (tùy chọn)</label>
              <div className="voucher-input-row">
                <input
                  id="vh-book-voucher"
                  className="voucher-input"
                  value={voucherInput}
                  maxLength={24}
                  placeholder="VD: SALECUOITUAN, MAYANMOI..."
                  onChange={(e) => setVoucherInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyVoucher() } }}
                />
                <button
                  type="button"
                  className="vh-btn-outline"
                  style={{ minHeight: 42, padding: '0 14px' }}
                  onClick={applyVoucher}
                  disabled={voucher.status === 'checking'}
                >
                  {voucher.status === 'checking' ? '...' : 'Áp Dụng'}
                </button>
              </div>
              {voucher.status === 'error' && (
                <p className="voucher-status error" role="alert" style={{ margin: '4px 0 0' }}>
                  <AlertCircle size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {voucher.error}
                </p>
              )}
              {voucher.status === 'applied' && (
                <div className="voucher-applied" role="status" style={{ marginTop: 6 }}>
                  <div>
                    <b><Check size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {voucher.data.code}</b>
                    <small style={{ marginLeft: 6 }}>Giảm {formatCurrency(discount)}</small>
                  </div>
                  <button type="button" className="voucher-clear" onClick={clearVoucher}>Gỡ mã</button>
                </div>
              )}
            </div>
          </div>

          {/* Phương thức thanh toán */}
          <div className="vh-form-row-1">
            <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Phương Thức Thanh Toán
            </label>
            <PaymentMethodSelector method={method} setMethod={setMethod} session={session} totalAmount={total} />
          </div>

          {/* Khối Tóm Tắt Đúng Định Dạng Ảnh Mẫu */}
          <div className="vh-confirm-summary-lines">
            <div>Số Phòng Trống: <b>{availableCount}</b></div>
            <div>Số ngày Đặt: <b>{safeNights}</b> ({roomsCount} phòng × {formatCurrency(room.price)}/đêm)</div>
            {discount > 0 && (
              <div style={{ color: '#1f8a7a' }}>Giảm giá voucher: <b>-{formatCurrency(discount)}</b></div>
            )}
            <div className="total-line">
              Tổng số tiền phải trả: {new Intl.NumberFormat('vi-VN').format(total)} vnđ
            </div>
          </div>

          <button
            type="button"
            className="vh-confirm-submit-btn"
            onClick={handlePayment}
            disabled={paying}
          >
            {paying ? 'Đang Xử Lý Đặt Phòng…' : 'Đặt Ngay'}
          </button>

          {!session && (
            <p style={{ margin: '10px 0 0', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              Bạn cần đăng nhập để hoàn tất xác nhận đặt phòng.
            </p>
          )}
        </div>
      </div>

      {/* Bình luận & Đánh giá của khách hàng */}
      <div style={{ marginTop: 32 }}>
        <HotelReviews hotelId={hotel.id} session={session} />
      </div>
    </section>
  )
}
