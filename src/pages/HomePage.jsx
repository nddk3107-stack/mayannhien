// src/pages/HomePage.jsx — Trang chủ Website Quản lý & Đặt phòng 1 Khách sạn Mây An Nhiên Hotel
import { useContext, useEffect, useState } from 'react'
import {
  Wifi,
  Snowflake,
  Waves,
  Utensils,
  Sparkles,
  Star,
  Phone,
  Mail,
  MapPin,
  Clock,
  Share2,
  Globe,
  Copy,
  Check,
  ChevronsRight,
  BedDouble,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { CatalogCtx } from '../data/CatalogContext.js'
import { formatCurrency, localRooms } from '../data/constants.js'
import { SearchCard } from '../components/SearchCard.jsx'

const HERO_SLIDES = [
  {
    image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=85',
    badge: 'Mây An Nhiên Hotel · Biển Mỹ Khê, Đà Nẵng',
    title: 'Trải Nghiệm Kỳ Nghỉ Trọn Vẹn Tại Mây An Nhiên Hotel',
    subtitle: 'Đặt phòng trực tiếp với giá niêm yết minh bạch, xác nhận tức thì và lễ tân hỗ trợ 24/7.',
  },
  {
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1600&q=85',
    badge: 'Không Gian Nghỉ Dưỡng Sang Trọng',
    title: 'Đa Dạng Hạng Phòng Tiện Nghi Chuẩn 5 Sao',
    subtitle: 'Từng căn phòng được chăm chút tỉ mỉ với tầm nhìn hướng biển, hồ bơi vô cực và buffet sáng mỗi ngày.',
  },
  {
    image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1600&q=85',
    badge: 'Ưu Đãi Đặt Phòng Trực Tuyến',
    title: 'Giảm Đến 15% Khi Đặt Phòng Trực Tiếp Tại Khách Sạn',
    subtitle: 'Thanh toán an toàn bằng VietQR, ví điện tử hoặc thanh toán linh hoạt ngay tại quầy lễ tân.',
  },
]

const HOME_FACILITIES = [
  { Icon: Wifi, title: 'Wi-Fi Tốc Độ Cao' },
  { Icon: Snowflake, title: 'Điều Hòa 2 Chiều' },
  { Icon: Waves, title: 'Hồ Bơi Vô Cực' },
  { Icon: Utensils, title: 'Nhà Hàng & Bữa Sáng' },
  { Icon: Sparkles, title: 'Spa & Thư Giãn' },
]

const TESTIMONIALS = [
  {
    name: 'Nguyễn Quang Huy',
    stay: 'Phòng Deluxe Giáp Biển',
    text: 'Phòng rất sạch sẽ, sáng sủa và đầy đủ tiện nghi. Quy trình đặt phòng và xác nhận trên web cực kỳ nhanh gọn, nhân viên lễ tân tiếp đón niềm nở.',
    rating: 5,
  },
  {
    name: 'Trần Minh Anh',
    stay: 'Phòng Suite View Biển',
    text: 'Không gian yên tĩnh, ban công view biển tuyệt đẹp. Bữa sáng ngon miệng và thanh toán VietQR tự động xác nhận ngay lập tức, gia đình mình rất hài lòng.',
    rating: 5,
  },
  {
    name: 'Lê Hoàng Nam',
    stay: 'Phòng Twin Tiêu Chuẩn',
    text: 'Vị trí ngay sát biển Mỹ Khê thuận tiện đi lại. Mức giá hợp lý so với chất lượng phòng 5 sao, áp dụng mã giảm giá cuối tuần rất tiết kiệm.',
    rating: 5,
  },
]

function getRoomImage(room, hotel) {
  if (Array.isArray(room?.images) && room.images[0]) return room.images[0]
  const bgString = hotel?.image
  if (bgString) {
    const match = String(bgString).match(/url\(([^)]+)\)/)
    if (match && match[1]) return match[1].replace(/['"]/g, '')
    if (String(bgString).startsWith('http')) return bgString
  }
  return 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=85'
}

export default function HomePage({
  setPage,
  keyword,
  setKeyword,
  setPassengers,
  dates,
  setDates,
  onSearch,
  promo,
  setPromo,
  onChooseRoom,
  onQuickBookRoom,
  isAdmin,
  onAdminAddRoom,
  onAdminEditRoom,
  onAdminDeleteRoom,
  contactInfo,
}) {
  const { catalog } = useContext(CatalogCtx)
  const [slideIdx, setSlideIdx] = useState(0)
  const [copiedId, setCopiedId] = useState(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((curr) => (curr + 1) % HERO_SLIDES.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [])

  const roomsSource = (Array.isArray(catalog?.rooms) && catalog.rooms.length > 0) ? catalog.rooms : localRooms
  const hotelsSource = catalog?.hotels || []
  const featuredRooms = roomsSource.slice(0, 6)
  const promoList = catalog?.promos || []

  const handleCopyPromo = (item) => {
    setPromo?.(item)
    setCopiedId(item.id)
    try {
      navigator.clipboard?.writeText(item.code)
    } catch { /* ignore */ }
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === item.id ? null : curr))
    }, 2000)
  }

  return (
    <div className="vh-home">
      {/* 1. HERO CAROUSEL */}
      <section className="vh-hero-wrap" aria-label="Banner khách sạn nổi bật">
        <div className="vh-hero-slider">
          {HERO_SLIDES.map((slide, idx) => (
            <div key={slide.title} className={`vh-hero-slide ${idx === slideIdx ? 'active' : ''}`}>
              <img src={slide.image} alt={slide.title} />
              <div className="vh-hero-overlay">
                <span className="vh-hero-badge">{slide.badge}</span>
                <h1>{slide.title}</h1>
                <p>{slide.subtitle}</p>
              </div>
            </div>
          ))}
          <div className="vh-hero-dots" role="tablist" aria-label="Chọn ảnh banner">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.title}
                type="button"
                className={`vh-hero-dot ${idx === slideIdx ? 'active' : ''}`}
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 2. FLOATING AVAILABILITY CHECK FORM */}
      <SearchCard
        keyword={keyword}
        setKeyword={setKeyword}
        setPassengers={setPassengers}
        dates={dates}
        setDates={setDates}
        onSubmit={onSearch}
      />

      {/* 3. CÁC HẠNG PHÒNG CỦA CHÚNG TÔI */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Phòng Của Chúng Tôi</h2>
            <div className="vh-hline" />
          </div>

          {isAdmin && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              background: 'rgba(46, 193, 172, 0.1)',
              border: '1px solid #2ec1ac',
              borderRadius: 10,
              padding: '12px 16px',
              marginBottom: 22,
            }}>
              <strong style={{ color: '#0f766e', fontSize: 14.5 }}>
                Chế độ Admin: Bạn có thể thêm, sửa thông tin, tải ảnh hoặc xóa phòng trực tiếp ngay tại đây.
              </strong>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="vh-btn-teal" style={{ padding: '7px 14px', fontSize: 13.5 }} onClick={onAdminAddRoom}>
                  <Plus size={15} /> Thêm Phòng Mới
                </button>
                <button type="button" className="vh-btn-outline" style={{ padding: '7px 14px', fontSize: 13.5 }} onClick={() => setPage?.('admin')}>
                  Quản Trị Admin
                </button>
              </div>
            </div>
          )}

          <div className="vh-rooms-grid">
            {featuredRooms.map((room) => {
              const parentHotel = hotelsSource.find((h) => h.id === room.hotelId) || hotelsSource[0]
              const displayPerks = [
                ...(room.breakfast ? ['Bữa sáng'] : []),
                ...(room.freeCancellation ? ['Miễn phí hủy'] : []),
                ...(Array.isArray(room.amenities) ? room.amenities.slice(0, 3) : []),
              ].slice(0, 4)
              return (
                <article key={room.id} className="vh-room-card">
                  <div className="vh-room-thumb">
                    <img src={getRoomImage(room, parentHotel)} alt={room.name} loading="lazy" />
                    {room.freeCancellation && <span className="vh-room-promo-tag">Miễn Phí Hủy</span>}
                  </div>

                  <div className="vh-room-body">
                    <h3>{room.name}</h3>
                    <p className="vh-room-price">
                      {formatCurrency(room.price)} <span>/ đêm</span>
                    </p>

                    <div className="vh-meta-block">
                      <h4>Thông Số Phòng</h4>
                      <div className="vh-pills">
                        <span className="vh-pill">
                          <BedDouble size={12} color="#2ec1ac" /> {room.bedType || '1 giường đôi lớn'}
                        </span>
                        {room.sizeSqm ? (
                          <span className="vh-pill">
                            <Maximize2 size={12} color="#2ec1ac" /> {room.sizeSqm} m²
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Tiện Nghi</h4>
                      <div className="vh-pills">
                        {displayPerks.map((perk) => (
                          <span key={perk} className="vh-pill">{perk}</span>
                        ))}
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Sức Chứa</h4>
                      <div className="vh-pills">
                        <span className="vh-pill">{room.maxAdults || 2} Người lớn</span>
                        {room.maxChildren > 0 && (
                          <span className="vh-pill">{room.maxChildren} Trẻ em</span>
                        )}
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Đánh Giá</h4>
                      <div className="vh-stars">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star key={idx} size={15} fill="#f59e0b" color="#f59e0b" />
                        ))}
                        <span className="vh-stars-score">{parentHotel?.rating || 9.2}/10</span>
                      </div>
                    </div>

                    <div className="vh-room-actions">
                      <button
                        type="button"
                        className="vh-btn-teal"
                        onClick={() => onQuickBookRoom?.(parentHotel, room)}
                      >
                        Đặt Ngay
                      </button>
                      <button
                        type="button"
                        className="vh-btn-outline"
                        onClick={() => onChooseRoom?.(parentHotel, room)}
                      >
                        Chi Tiết
                      </button>
                    </div>
                    {isAdmin && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 10, borderTop: '1px dashed #cbd5e1' }}>
                        <button
                          type="button"
                          onClick={() => onAdminEditRoom?.(room)}
                          style={{
                            flex: 1,
                            border: '1px solid #2ec1ac',
                            background: 'rgba(46, 193, 172, 0.08)',
                            color: '#0f766e',
                            borderRadius: 6,
                            padding: '6px 10px',
                            fontSize: 12.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                          }}
                        >
                          <Pencil size={13} /> Sửa &amp; Ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdminDeleteRoom?.(room)}
                          style={{
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            borderRadius: 6,
                            padding: '6px 10px',
                            fontSize: 12.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 4,
                          }}
                        >
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

          <div className="vh-section-more">
            <button type="button" className="vh-btn-outline" onClick={() => setPage?.('hotel')}>
              <span>Xem Tất Cả Phòng</span>
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* 4. TIỆN NGHI CỦA CHÚNG TÔI */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Tiện Nghi Của Chúng Tôi</h2>
            <div className="vh-hline" />
          </div>

          <div className="vh-facilities-home-grid">
            {HOME_FACILITIES.map(({ Icon, title }) => (
              <div key={title} className="vh-facility-mini">
                <div className="vh-facility-icon-circle">
                  <Icon size={28} strokeWidth={1.8} />
                </div>
                <h4>{title}</h4>
              </div>
            ))}
          </div>

          <div className="vh-section-more">
            <button type="button" className="vh-btn-outline" onClick={() => setPage?.('facilities')}>
              <span>Xem Tất Cả Tiện Nghi</span>
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* 5. MÃ GIẢM GIÁ ĐẶT PHÒNG */}
      {promoList.length > 0 && (
        <section id="promo-section" className="vh-section">
          <div className="vh-container">
            <div className="vh-section-head">
              <h2>Ưu Đãi Đặt Phòng</h2>
              <div className="vh-hline" />
            </div>

            <div className="vh-promo-grid">
              {promoList.map((item) => {
                const isSelected = promo?.id === item.id
                const isCopied = copiedId === item.id
                return (
                  <article key={item.id} className={`vh-promo-card ${isSelected ? 'selected' : ''}`}>
                    <div>
                      <h3>{item.desc || `Ưu đãi giảm ${Math.round((item.rate || 0.1) * 100)}%`}</h3>
                      <p>Áp dụng khi xác nhận đặt phòng trực tuyến tại Mây An Nhiên Hotel.</p>
                    </div>
                    <div className="vh-promo-foot">
                      <span className="vh-promo-code">{item.code}</span>
                      <button
                        type="button"
                        className="vh-btn-teal"
                        style={{ padding: '6px 14px', fontSize: '13px' }}
                        onClick={() => handleCopyPromo(item)}
                      >
                        {isCopied ? <><Check size={14} /> Đã Chép</> : <><Copy size={14} /> Sao Chép</>}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* 6. ĐÁNH GIÁ TỪ KHÁCH HÀNG */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Đánh Giá Từ Khách Hàng</h2>
            <div className="vh-hline" />
          </div>

          <div className="vh-testimonials-grid">
            {TESTIMONIALS.map((review) => (
              <article key={review.name} className="vh-testimonial-card">
                <div className="vh-testimonial-user">
                  <div className="vh-testimonial-avatar">{review.name.charAt(0)}</div>
                  <div>
                    <h4>{review.name}</h4>
                    <small>{review.stay}</small>
                  </div>
                </div>
                <p>{review.text}</p>
                <div className="vh-stars">
                  {Array.from({ length: review.rating }).map((_, idx) => (
                    <Star key={idx} size={15} fill="#f59e0b" color="#f59e0b" />
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. LIÊN HỆ VỚI CHÚNG TÔI (không dùng bản đồ) */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Liên Hệ Với Chúng Tôi</h2>
            <div className="vh-hline" />
          </div>

          <div className="vh-reach-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
            <div className="vh-info-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Thông Tin Khách Sạn</h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPage?.('contact')}
                    style={{
                      border: '1px solid #2ec1ac',
                      background: 'rgba(46, 193, 172, 0.08)',
                      color: '#0f766e',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Sửa liên hệ
                  </button>
                )}
              </div>
              <p className="vh-contact-link" style={{ marginBottom: 10 }}>
                <MapPin size={16} color="#2ec1ac" /> {contactInfo?.address || 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng'}
              </p>
              <p className="vh-contact-link" style={{ marginBottom: 10 }}>
                <Clock size={16} color="#2ec1ac" /> Nhận phòng: {contactInfo?.checkinTime || '14:00'} · Trả phòng: {contactInfo?.checkoutTime || '12:00'}
              </p>
              {(contactInfo?.emails?.length ? contactInfo.emails : [{ id: 'e1', email: 'hotro@mayannhien.vn' }]).map((em) => (
                <a key={em.id || em.email} className="vh-contact-link" href={`mailto:${em.email}`}>
                  <Mail size={16} color="#2ec1ac" /> {em.email}
                </a>
              ))}
            </div>

            <div className="vh-contact-stack">
              <div className="vh-info-card">
                <h3>Gọi Cho Chúng Tôi</h3>
                {(contactInfo?.phones?.length ? contactInfo.phones : [
                  { id: 'p1', label: 'Lễ tân 24/7', number: '+84 1900 1833' },
                  { id: 'p2', label: 'Đặt phòng đoàn', number: '+84 888 131 067' },
                ]).map((p) => (
                  <a key={p.id || p.number} className="vh-contact-link" href={`tel:${String(p.number).replace(/\s+/g, '')}`}>
                    <Phone size={16} color="#2ec1ac" /> {p.number}{p.label ? ` (${p.label})` : ''}
                  </a>
                ))}
              </div>

              <div className="vh-info-card">
                <h3>Theo Dõi Chúng Tôi</h3>
                <div>
                  {(contactInfo?.socials?.length ? contactInfo.socials : [
                    { id: 's1', label: 'Facebook', url: '' },
                    { id: 's2', label: 'Instagram', url: '' },
                  ]).map((s) => (
                    <a
                      key={s.id || s.label}
                      className="vh-social-badge"
                      href={s.url && s.url.startsWith('http') ? s.url : '#/contact'}
                      target={s.url && s.url.startsWith('http') ? '_blank' : undefined}
                      rel={s.url && s.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                      onClick={(e) => { if (!s.url || !s.url.startsWith('http')) { e.preventDefault(); setPage?.('contact') } }}
                    >
                      {/facebook/i.test(s.label) ? <Share2 size={15} /> : <Globe size={15} />} {s.label}
                    </a>
                  ))}
                  <a className="vh-social-badge" href="#/contact" onClick={(e) => { e.preventDefault(); setPage?.('contact') }}>
                    <Mail size={15} /> Gửi Tin Nhắn
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
