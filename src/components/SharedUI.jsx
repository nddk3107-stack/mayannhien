// src/components/SharedUI.jsx — Các thành phần giao diện dùng chung (Card, Filter, Loader, Hero)
import React, { useState } from 'react'
import {
  ArrowRight,
  Building2,
  Check,
  Coffee,
  Headset,
  Lock,
  MapPin,
  MessageSquare,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Wifi,
  X,
} from 'lucide-react'
import {
  formatCurrency,
} from '../data/constants.js'

export function PageHero({ icon, title, text }) {
  const IconComp =
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && !React.isValidElement(icon))
      ? icon
      : null

  return (
    <div className="page-hero">
      <span>{IconComp ? <IconComp size={28} strokeWidth={1.8} /> : icon}</span>
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  )
}

export function FilterPanel({ filters, setFilters }) {
  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value }))
  const resetFilters = () => setFilters({
    promoOnly: false,
    freeCancel: false,
    highRating: false,
    central: false,
    maxPrice: 5000000,
  })

  return (
    <aside className="filter-panel man-filter-sidebar">
      <div className="man-filter-head">
        <h3>
          <SlidersHorizontal size={16} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Bộ lọc tìm kiếm
        </h3>
        <button type="button" className="man-filter-reset-btn" onClick={resetFilters}>
          <RotateCcw size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Đặt lại
        </button>
      </div>

      <div className="man-filter-group">
        <h4>Khoảng giá mỗi đêm</h4>
        <div className="range-box man-range-box">
          <div className="man-range-labels">
            <span>500.000 ₫</span>
            <strong>Tối đa: {formatCurrency(filters.maxPrice)}</strong>
          </div>
          <input
            type="range"
            min="500000"
            max="5000000"
            step="100000"
            value={filters.maxPrice}
            onChange={(event) => update('maxPrice', Number(event.target.value))}
          />
        </div>
      </div>

      <div className="man-filter-group">
        <h4>Tiện ích & Chính sách</h4>
        <label className="man-filter-check">
          <input
            type="checkbox"
            checked={filters.freeCancel}
            onChange={(event) => update('freeCancel', event.target.checked)}
          />
          <span><Check size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Miễn phí hủy phòng</span>
        </label>
        <label className="man-filter-check">
          <input
            type="checkbox"
            checked={filters.central}
            onChange={(event) => update('central', event.target.checked)}
          />
          <span><Coffee size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Bao gồm bữa sáng</span>
        </label>
        <label className="man-filter-check">
          <input
            type="checkbox"
            checked={filters.promoOnly}
            onChange={(event) => update('promoOnly', event.target.checked)}
          />
          <span><Tag size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Ưu đãi / khuyến mãi</span>
        </label>
      </div>

      <div className="man-filter-group">
        <h4>Sức chứa & Trải nghiệm</h4>
        <label className="man-filter-check">
          <input
            type="checkbox"
            checked={filters.highRating}
            onChange={(event) => update('highRating', event.target.checked)}
          />
          <span><Star size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Phòng rộng / gia đình (≥ 3 khách)</span>
        </label>
      </div>
    </aside>
  )
}

export function EmptyResult({ text }) {
  return (
    <div className="empty-result">
      <strong>Không tìm thấy kết quả</strong>
      <p>{text}</p>
    </div>
  )
}

export function HotelCard({ hotel, onChoose, onOpenReviews, chooseLabel = 'Chọn phòng' }) {
  const originalPrice = Math.round(hotel.price * 1.22)
  const hasPromoFlag = Boolean(hotel.promo || hotel.hasPromo)
  const starsCount = Math.max(1, Math.min(5, Number(hotel.stars) || 4))
  const extraPerks = Array.isArray(hotel.perks) ? hotel.perks : []

  return (
    <article className="hotel-card man-horizontal-hotel-card">
      {/* Left Zone: Media */}
      <div className="man-hotel-media" style={{ backgroundImage: hotel.image }}>
        <span className="man-media-loc-badge">
          <MapPin size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {hotel.location}
        </span>
        {hasPromoFlag && (
          <span className="man-media-discount-ribbon">
            <Tag size={12} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Tiết kiệm 25%
          </span>
        )}
        <span className="man-media-curated-badge">
          <Sparkles size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Mây An Nhiên Tuyển Chọn
        </span>
      </div>

      {/* Middle Zone: Property Info */}
      <div className="man-hotel-info">
        <div className="man-hotel-type-row">
          <span className="man-hotel-type-chip">
            <Building2 size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Khách sạn & Resort
          </span>
          <span className="man-hotel-stars" aria-label={`${starsCount} sao`} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
            {Array.from({ length: starsCount }).map((_, idx) => (
              <Star key={idx} size={13} strokeWidth={1.8} fill="currentColor" />
            ))}
          </span>
        </div>

        <h3 className="man-hotel-title">{hotel.name}</h3>
        <p className="man-hotel-address">
          <MapPin size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          {hotel.location}
        </p>

        <div className="man-hotel-rating-row">
          <span className="man-score-badge">
            <b>{hotel.rating || '9.0'}</b>
            <small>/10</small>
          </span>
          <span className="man-score-sentiment">
            {(hotel.rating || 9) >= 9 ? 'Tuyệt hảo' : 'Ấn tượng'}
          </span>
          {onOpenReviews && (
            <button
              type="button"
              className="man-review-btn"
              onClick={() => onOpenReviews(hotel)}
            >
              <MessageSquare size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Xem đánh giá
            </button>
          )}
        </div>

        <div className="man-hotel-perks">
          <span className="man-perk-chip highlight">
            <Check size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Miễn phí hủy phòng
          </span>
          <span className="man-perk-chip">
            <Coffee size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Bữa sáng tự chọn
          </span>
          <span className="man-perk-chip">
            <Wifi size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Wi-Fi tốc độ cao
          </span>
          {hotel.note && <span className="man-perk-chip">{hotel.note}</span>}
          {extraPerks.map((perk) => (
            <span key={perk} className="man-perk-chip">{perk}</span>
          ))}
        </div>
      </div>

      {/* Right Zone: Price & CTA Column */}
      <div className="man-hotel-cta-col">
        <div className="man-hotel-price-group">
          <span className="man-price-caption">Giá mỗi đêm từ</span>
          <span className="man-price-old">{formatCurrency(originalPrice)}</span>
          <strong className="man-price-now">{formatCurrency(hotel.price)}</strong>
          <span className="man-price-tax-note">
            <Check size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Đã gồm thuế & phí
          </span>
        </div>
        <button
          type="button"
          className="man-choose-room-btn pay-cta-btn"
          onClick={() => onChoose(hotel)}
        >
          {chooseLabel}
        </button>
      </div>
    </article>
  )
}

export function SearchSummary({ search, onClear }) {
  if (!search) return null
  const dateText = (
    <>
      Nhận phòng {search.dates.depart} <ArrowRight size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle' }} /> Trả phòng {search.dates.ret}
    </>
  )

  return (
    <div className="search-summary">
      <div>
        <b>{search.keyword ? `Kết quả phòng cho "${search.keyword}"` : 'Tất cả hạng phòng đang mở đặt'}</b>
        <span>{dateText} · {search.passengers} khách</span>
      </div>
      <button type="button" onClick={onClear}>Xóa bộ tìm kiếm</button>
    </div>
  )
}

export function ResultsCount({ count, unit }) {
  return <p className="results-count">{count} {unit} phù hợp với yêu cầu của bạn</p>
}

export function SkeletonList({ count = 3, label = 'Đang tải dữ liệu...' }) {
  return (
    <div className="skeleton-wrap" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-block" key={index} />
      ))}
      <p className="skeleton-label">{label}</p>
    </div>
  )
}

/* ==================== MODAL THANH TOÁN AN TOÀN & HỖ TRỢ 24/7 ==================== */
export function TrustInfoModal({ activeModal, onClose }) {
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Xin chào! Đội ngũ hỗ trợ 24/7 Mây An Nhiên luôn sẵn sàng giúp bạn. Bạn cần hỗ trợ đặt phòng khách sạn gì?' },
  ])
  const [input, setInput] = useState('')

  if (!activeModal) return null

  const quickReplies = [
    'Chính sách hoàn hủy phòng',
    'Thanh toán SePay / MoMo / Ví',
    'Đổi ngày nhận / trả phòng',
    'Gặp nhân viên lễ tân tư vấn',
  ]

  const sendReply = (text) => {
    const clean = text.trim()
    if (!clean) return
    let answer = 'Cảm ơn bạn đã nhắn tin! Yêu cầu của bạn đã được chuyển tới bộ phận đặt phòng (Hotline 1900 6868).'
    if (/hủy|hoàn/i.test(clean)) answer = 'Bạn có thể tự hủy đơn trực tiếp tại mục "Đặt chỗ của tôi". Các phòng có nhãn "Miễn phí hủy phòng" được hoàn 100%.'
    else if (/momo|sepay|ví|thanh toán/i.test(clean)) answer = 'Mây An Nhiên hỗ trợ thanh toán qua SePay VietQR, Ví Mây An Nhiên Pay, MoMo và thẻ ngân hàng.'
    else if (/đổi ngày/i.test(clean)) answer = 'Để đổi ngày nhận hoặc trả phòng, vui lòng cung cấp mã đơn (MANxxxxxxx) hoặc gọi 1900 6868 để được hỗ trợ miễn phí.'
    setMessages((prev) => [...prev, { from: 'user', text: clean }, { from: 'bot', text: answer }])
    setInput('')
  }

  return (
    <div className="login-overlay" onClick={onClose} role="presentation">
      <div className="momo-seat-modal compact" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="login-close" onClick={onClose} aria-label="Đóng">
          <X size={18} strokeWidth={1.8} />
        </button>

        {activeModal === 'security' ? (
          <div className="trust-modal-body">
            <h3>
              <Lock size={18} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Thanh toán an toàn & Bảo mật
            </h3>
            <p className="muted">Mọi giao dịch đặt phòng trên Mây An Nhiên đều được mã hóa và bảo vệ nhiều lớp.</p>
            <ul className="ins-perks">
              <li><Check size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Hỗ trợ SePay VietQR, Ví Mây An Nhiên Pay, MoMo & Thẻ ngân hàng</li>
              <li><Check size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Phiên đăng nhập bảo vệ bằng HttpOnly Cookie & chống CSRF</li>
              <li><Check size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Chống tạo trùng đơn đặt phòng (Idempotency Key) khi bấm thanh toán</li>
              <li><Check size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Hoàn tiền minh bạch theo chính sách từng khách sạn & resort</li>
            </ul>
            <button type="button" className="pay-btn" onClick={onClose}>Đã hiểu</button>
          </div>
        ) : (
          <div className="trust-modal-body">
            <h3>
              <Headset size={18} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Hỗ trợ khách hàng 24/7
            </h3>
            <p className="muted">Hotline: <b>1900 6868</b> · Email: <b>hotro@mayan.vn</b></p>
            <div className="support-chat-box">
              {messages.map((m, idx) => (
                <div key={idx} className={`chat-bubble ${m.from}`}>{m.text}</div>
              ))}
            </div>
            <div className="support-quick-chips">
              {quickReplies.map((q) => (
                <button type="button" key={q} className="momo-filter-chip" onClick={() => sendReply(q)}>{q}</button>
              ))}
            </div>
            <form
              className="support-chat-form"
              onSubmit={(e) => { e.preventDefault(); sendReply(input) }}
            >
              <input
                value={input}
                maxLength={200}
                placeholder="Nhập câu hỏi của bạn..."
                onChange={(e) => setInput(e.target.value)}
              />
              <button type="submit" className="pay-btn">Gửi</button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
