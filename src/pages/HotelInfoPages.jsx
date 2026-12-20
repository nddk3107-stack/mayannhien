// src/pages/HotelInfoPages.jsx — Các trang Tiện Nghi, Liên Hệ, Giới Thiệu (Chuẩn mẫu Vinh Hotel)
import { useState } from 'react'
import {
  Wifi,
  Snowflake,
  Waves,
  Utensils,
  Sparkles,
  Car,
  Phone,
  Mail,
  MapPin,
  Share2,
  Globe,
  BedDouble,
  Users,
  Star,
  Award,
  Send,
} from 'lucide-react'

const FULL_FACILITIES = [
  {
    Icon: Wifi,
    title: 'Wi-Fi Tốc Độ Cao',
    desc: 'Hệ thống Internet cáp quang tốc độ cao phủ sóng toàn bộ sảnh, khu vực hồ bơi và từng phòng nghỉ hoàn toàn miễn phí.',
  },
  {
    Icon: Snowflake,
    title: 'Điều Hòa 2 Chiều Inverter',
    desc: 'Trang bị điều hòa hiện đại vận hành êm ái, lọc không khí sạch giúp duy trì nhiệt độ dễ chịu suốt 4 mùa.',
  },
  {
    Icon: Waves,
    title: 'Hồ Bơi Vô Cực Ngoài Trời',
    desc: 'Hồ bơi nước ấm tầm nhìn toàn cảnh, trang bị ghế tắm nắng và quầy đồ uống phục vụ từ 06:00 đến 21:00 hàng ngày.',
  },
  {
    Icon: Utensils,
    title: 'Nhà Hàng & Buffet Sáng',
    desc: 'Thực đơn Á - Âu phong phú với nguyên liệu tươi mới mỗi ngày, miễn phí buffet sáng tiêu chuẩn cho khách lưu trú.',
  },
  {
    Icon: Sparkles,
    title: 'Spa & Chăm Sóc Sức Khỏe',
    desc: 'Liệu trình massage thảo dược, xông hơi khô - ướt giúp tái tạo năng lượng sau hành trình dài.',
  },
  {
    Icon: Car,
    title: 'Đưa Đón Sân Bay & Bãi Đỗ Xe',
    desc: 'Bãi đỗ xe rộng rãi có bảo vệ 24/7 cùng dịch vụ xe riêng đưa đón sân bay đúng giờ theo yêu cầu.',
  },
]

export function FacilitiesPage({ onNavigate }) {
  return (
    <section className="vh-container" style={{ paddingTop: 12 }}>
      <div className="vh-page-header centered">
        <h1>Tiện Nghi Của Chúng Tôi</h1>
        <div className="vh-hline" />
        <p className="vh-section-sub">
          Mây An Nhiên Hotel trang bị đầy đủ tiện nghi chuẩn nghỉ dưỡng 4 - 5 sao nhằm mang lại trải nghiệm thoải mái nhất cho mọi chuyến công tác và du lịch.
        </p>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
          <span>&gt;</span>
          <span className="current">Tiện Nghi</span>
        </nav>
      </div>

      <div className="vh-facilities-full-grid" style={{ marginTop: 16 }}>
        {FULL_FACILITIES.map(({ Icon, title, desc }) => (
          <article key={title} className="vh-facility-card">
            <div className="vh-facility-card-head">
              <div className="vh-facility-icon-circle" style={{ width: 48, height: 48 }}>
                <Icon size={24} strokeWidth={1.8} />
              </div>
              <h3>{title}</h3>
            </div>
            <p>{desc}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function ContactPage({ onNavigate, notify }) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      notify?.('Vui lòng điền đầy đủ Họ tên, Email và Nội dung tin nhắn.')
      return
    }
    notify?.('Cảm ơn bạn đã liên hệ! Bộ phận lễ tân Mây An Nhiên sẽ phản hồi trong vòng 15 phút.')
    setForm({ name: '', email: '', subject: '', message: '' })
  }

  return (
    <section className="vh-container" style={{ paddingTop: 12 }}>
      <div className="vh-page-header centered">
        <h1>Liên Hệ Với Chúng Tôi</h1>
        <div className="vh-hline" />
        <p className="vh-section-sub">
          Đội ngũ lễ tân và chăm sóc khách hàng Mây An Nhiên luôn sẵn sàng lắng nghe, hỗ trợ đặt phòng và giải đáp mọi thắc mắc 24/7.
        </p>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
          <span>&gt;</span>
          <span className="current">Liên Hệ</span>
        </nav>
      </div>

      <div className="vh-reach-grid" style={{ marginTop: 18 }}>
        <div className="vh-info-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: 18 }}>Thông Tin Khách Sạn</h3>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14.5, lineHeight: 1.6 }}>
              Mây An Nhiên Hotel tọa lạc ngay bờ biển Mỹ Khê, thuận tiện di chuyển đến sân bay quốc tế Đà Nẵng và trung tâm thành phố.
            </p>
            <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Địa Chỉ</h3>
            <p className="vh-contact-link" style={{ marginBottom: 14 }}>
              <MapPin size={16} color="#2ec1ac" /> Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng
            </p>
            <h3 style={{ margin: '14px 0 10px', fontSize: 16 }}>Đường Dây Nóng</h3>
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

          <div style={{ marginTop: 8 }}>
            <a className="vh-social-badge" href="#/contact" onClick={(e) => e.preventDefault()}>
              <Share2 size={15} /> Facebook
            </a>
            <a className="vh-social-badge" href="#/contact" onClick={(e) => e.preventDefault()}>
              <Globe size={15} /> Instagram
            </a>
          </div>
        </div>

        <form className="vh-confirm-right-card" onSubmit={handleSubmit}>
          <h2>Gửi Tin Nhắn Cho Chúng Tôi</h2>
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-c-name">Họ và Tên</label>
              <input
                id="vh-c-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nhập họ tên của bạn"
                required
              />
            </div>
          </div>
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-c-email">Email</label>
              <input
                id="vh-c-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="email@cuaban.com"
                required
              />
            </div>
          </div>
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-c-subject">Tiêu Đề</label>
              <input
                id="vh-c-subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="VD: Hỏi về phòng gia đình / đặt phòng đoàn"
              />
            </div>
          </div>
          <div className="vh-form-row-1">
            <div className="vh-field">
              <label htmlFor="vh-c-msg">Nội Dung</label>
              <textarea
                id="vh-c-msg"
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Nhập nội dung cần hỗ trợ..."
                required
              />
            </div>
          </div>
          <button type="submit" className="vh-btn-teal" style={{ width: '100%', minHeight: 44 }}>
            <Send size={16} /> Gửi Tin Nhắn
          </button>
        </form>
      </div>
    </section>
  )
}

const ABOUT_STATS = [
  { Icon: BedDouble, value: '120+', label: 'Phòng Nghỉ Cao Cấp' },
  { Icon: Users, value: '12.000+', label: 'Khách Hàng Hài Lòng' },
  { Icon: Star, value: '4.9/5', label: 'Đánh Giá Thực Tế' },
  { Icon: Award, value: '24/7', label: 'Lễ Tân Hỗ Trợ' },
]

export function AboutPage({ onNavigate }) {
  return (
    <section className="vh-container" style={{ paddingTop: 12 }}>
      <div className="vh-page-header centered">
        <h1>Giới Thiệu Về Chúng Tôi</h1>
        <div className="vh-hline" />
        <p className="vh-section-sub">
          Mây An Nhiên Hotel — Điểm đến lưu trú thanh bình kết hợp công nghệ quản lý đặt phòng trực tuyến hiện đại, minh bạch.
        </p>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
          <span>&gt;</span>
          <span className="current">Giới Thiệu</span>
        </nav>
      </div>

      <div className="vh-about-hero" style={{ marginTop: 22 }}>
        <div>
          <h2>Không Gian Nghỉ Dưỡng Bên Bờ Biển Mỹ Khê</h2>
          <p>
            Mây An Nhiên Hotel là khách sạn nghỉ dưỡng 5 sao tọa lạc trên đường Võ Nguyên Giáp, bên bờ biển Mỹ Khê, Đà Nẵng. Chúng tôi được xây dựng với sứ mệnh mang đến trải nghiệm đặt phòng trực tiếp dễ dàng, minh bạch và đáng tin cậy cho mọi du khách.
          </p>
          <p>
            Mọi phòng nghỉ đều được kiểm duyệt chặt chẽ về vệ sinh, nội thất, tiện nghi và chất lượng phục vụ. Hệ thống hỗ trợ xác nhận đặt phòng tức thì, thanh toán VietQR tự động và check-in bằng mã QR tiện lợi tại lễ tân.
          </p>
          <div style={{ marginTop: 18, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="vh-btn-teal" onClick={() => onNavigate?.('hotel')}>
              Khám Phá Phòng Ngay
            </button>
            <button type="button" className="vh-btn-outline" onClick={() => onNavigate?.('contact')}>
              Liên Hệ Hợp Tác
            </button>
          </div>
        </div>

        <img
          src="https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1000&q=85"
          alt="Không gian sảnh khách sạn Mây An Nhiên"
        />
      </div>

      <div className="vh-stats-grid">
        {ABOUT_STATS.map(({ Icon, value, label }) => (
          <div key={label} className="vh-stat-card">
            <div className="vh-facility-icon-circle" style={{ width: 54, height: 54 }}>
              <Icon size={26} strokeWidth={1.8} />
            </div>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
