// src/pages/HomePage.jsx — Trang chủ Website Quản lý & Đặt phòng Khách sạn Mây An Nhiên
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
  Share2,
  Globe,
  Copy,
  Check,
  ChevronsRight,
} from 'lucide-react'
import { CatalogCtx } from '../data/CatalogContext.js'
import { formatCurrency } from '../data/constants.js'
import { SearchCard } from '../components/SearchCard.jsx'

const HERO_SLIDES = [
  {
    image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=85',
    badge: 'Hệ thống Khách sạn & Nghỉ dưỡng Cao cấp',
    title: 'Trải Nghiệm Kỳ Nghỉ Trọn Vẹn Tại Mây An Nhiên',
    subtitle: 'Đặt phòng nhanh chóng, giá niêm yết minh bạch, xác nhận tức thì và hỗ trợ tận tâm 24/7.',
  },
  {
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1600&q=85',
    badge: 'Không Gian Nghỉ Dưỡng Sang Trọng',
    title: 'Phòng Nghỉ Hiện Đại & Tiện Nghi Chuẩn 5 Sao',
    subtitle: 'Từng căn phòng được chăm chút tỉ mỉ với tầm nhìn hướng biển, hồ bơi vô cực và bữa sáng buffet.',
  },
  {
    image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1600&q=85',
    badge: 'Ưu Đãi Đặt Phòng Trực Tuyến',
    title: 'Giảm Đến 15% Khi Đặt Phòng Qua Hệ Thống',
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
    stay: 'Marina Bay Đà Nẵng Resort',
    text: 'Phòng rất sạch sẽ, sáng sủa và đầy đủ tiện nghi. Quy trình đặt phòng và xác nhận trên web cực kỳ nhanh gọn, nhân viên lễ tân tiếp đón niềm nở.',
    rating: 5,
  },
  {
    name: 'Trần Minh Anh',
    stay: 'Dalat Edensee Lake Resort',
    text: 'Không gian yên tĩnh, view hồ tuyệt đẹp. Bữa sáng ngon miệng và thanh toán VietQR tự động xác nhận ngay lập tức, gia đình mình rất hài lòng.',
    rating: 5,
  },
  {
    name: 'Lê Hoàng Nam',
    stay: 'Hanoi Old Quarter Stay',
    text: 'Vị trí ngay trung tâm thuận tiện đi lại. Mức giá hợp lý so với chất lượng phòng 4 sao, áp dụng mã giảm giá cuối tuần rất tiết kiệm.',
    rating: 5,
  },
]

function extractImageUrl(bgString) {
  if (!bgString) return 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=85'
  const match = String(bgString).match(/url\(([^)]+)\)/)
  if (match && match[1]) return match[1].replace(/['"]/g, '')
  if (String(bgString).startsWith('http')) return bgString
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
  onChooseItem,
  onQuickBook,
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

  const featuredHotels = (catalog?.hotels || []).slice(0, 6)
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

      {/* 3. PHÒNG CỦA CHÚNG TÔI */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Phòng Của Chúng Tôi</h2>
            <div className="vh-hline" />
          </div>

          <div className="vh-rooms-grid">
            {featuredHotels.map((hotel) => {
              const starCount = Math.min(5, Math.max(1, Number(hotel.stars) || 5))
              return (
                <article key={hotel.id} className="vh-room-card">
                  <div className="vh-room-thumb">
                    <img src={extractImageUrl(hotel.image)} alt={hotel.name} loading="lazy" />
                    {hotel.hasPromo && <span className="vh-room-promo-tag">Ưu Đãi</span>}
                  </div>

                  <div className="vh-room-body">
                    <h3>{hotel.name}</h3>
                    <p className="vh-room-price">
                      {formatCurrency(hotel.price)} <span>/ đêm</span>
                    </p>

                    <div className="vh-meta-block">
                      <h4>Khu Vực &amp; Đặc Điểm</h4>
                      <div className="vh-pills">
                        <span className="vh-pill">
                          <MapPin size={12} color="#2ec1ac" /> {hotel.city || hotel.location}
                        </span>
                        <span className="vh-pill">1 Phòng ngủ</span>
                        <span className="vh-pill">Ban công</span>
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Tiện Nghi</h4>
                      <div className="vh-pills">
                        {(hotel.perks || ['Wi-Fi miễn phí', 'Điều hòa', 'Bữa sáng']).map((perk) => (
                          <span key={perk} className="vh-pill">{perk}</span>
                        ))}
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Khách</h4>
                      <div className="vh-pills">
                        <span className="vh-pill">2 - 4 Người lớn</span>
                        <span className="vh-pill">1 - 2 Trẻ em</span>
                      </div>
                    </div>

                    <div className="vh-meta-block">
                      <h4>Đánh Giá</h4>
                      <div className="vh-stars">
                        {Array.from({ length: starCount }).map((_, idx) => (
                          <Star key={idx} size={15} fill="#f59e0b" color="#f59e0b" />
                        ))}
                        <span className="vh-stars-score">{hotel.rating}/10</span>
                      </div>
                    </div>

                    <div className="vh-room-actions">
                      <button
                        type="button"
                        className="vh-btn-teal"
                        onClick={() => (onQuickBook ? onQuickBook(hotel) : onChooseItem?.(hotel))}
                      >
                        Đặt Ngay
                      </button>
                      <button
                        type="button"
                        className="vh-btn-outline"
                        onClick={() => onChooseItem?.(hotel)}
                      >
                        Chi Tiết
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="vh-section-more">
            <button type="button" className="vh-btn-outline" onClick={() => setPage?.('hotel')}>
              <span>Xem Thêm Phòng</span>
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

      {/* 7. LIÊN HỆ VỚI CHÚNG TÔI */}
      <section className="vh-section">
        <div className="vh-container">
          <div className="vh-section-head">
            <h2>Liên Hệ Với Chúng Tôi</h2>
            <div className="vh-hline" />
          </div>

          <div className="vh-reach-grid">
            <div className="vh-map-box">
              <iframe
                title="Bản đồ vị trí Mây An Nhiên Hotel"
                className="vh-map-frame"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src="https://www.google.com/maps?q=16.0592,108.2435&z=14&output=embed"
              />
            </div>

            <div className="vh-contact-stack">
              <div className="vh-info-card">
                <h3>Gọi Cho Chúng Tôi</h3>
                <a className="vh-contact-link" href="tel:19001833">
                  <Phone size={16} color="#2ec1ac" /> +84 1900 1833 (Lễ tân 24/7)
                </a>
                <a className="vh-contact-link" href="tel:0888131067">
                  <Phone size={16} color="#2ec1ac" /> +84 888 131 067 (Đặt phòng đoàn)
                </a>
                <a className="vh-contact-link" href="mailto:hotro@mayannhien.vn">
                  <Mail size={16} color="#2ec1ac" /> hotro@mayannhien.vn
                </a>
              </div>

              <div className="vh-info-card">
                <h3>Theo Dõi Chúng Tôi</h3>
                <div>
                  <a className="vh-social-badge" href="#/contact" onClick={(e) => { e.preventDefault(); setPage?.('contact') }}>
                    <Share2 size={15} /> Facebook
                  </a>
                  <a className="vh-social-badge" href="#/contact" onClick={(e) => { e.preventDefault(); setPage?.('contact') }}>
                    <Globe size={15} /> Instagram
                  </a>
                  <a className="vh-social-badge" href="#/contact" onClick={(e) => { e.preventDefault(); setPage?.('contact') }}>
                    <MapPin size={15} /> Chỉ Đường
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
