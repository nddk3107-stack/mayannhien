// src/components/Footer.jsx — Chân trang chuẩn website quản lý khách sạn
import { Share2, Globe, Phone, Mail, MapPin, ShieldCheck } from 'lucide-react'

const FOOTER_LINKS = [
  { id: 'home', label: 'Trang Chủ' },
  { id: 'hotel', label: 'Phòng Nghỉ' },
  { id: 'facilities', label: 'Tiện Nghi' },
  { id: 'contact', label: 'Liên Hệ' },
  { id: 'about', label: 'Giới Thiệu' },
  { id: 'bookings', label: 'Phòng Đã Đặt' },
]

export function Footer({ onNavigate }) {
  return (
    <footer className="vh-footer">
      <div className="vh-footer-grid">
        <div>
          <h3 className="vh-footer-brand">Mây An Nhiên</h3>
          <p>
            Hệ thống đặt phòng và quản lý khách sạn trực tuyến Mây An Nhiên mang đến không gian
            nghỉ dưỡng tinh tế, phòng ốc tiện nghi chuẩn 4-5 sao, thủ tục nhận phòng nhanh chóng
            và dịch vụ chăm sóc khách hàng tận tâm 24/7 trên khắp Việt Nam.
          </p>
        </div>

        <div>
          <h4>Liên Kết</h4>
          <div className="vh-footer-links">
            {FOOTER_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h4>Theo Dõi &amp; Liên Hệ</h4>
          <div className="vh-footer-links">
            <a href="tel:19001833">
              <Phone size={15} /> 1900 1833 · 0888 131 067
            </a>
            <a href="mailto:hotro@mayannhien.vn">
              <Mail size={15} /> hotro@mayannhien.vn
            </a>
            <button type="button" onClick={() => onNavigate?.('contact')}>
              <MapPin size={15} /> Biển Mỹ Khê, Đà Nẵng &amp; Hệ thống toàn quốc
            </button>
            <button type="button" onClick={() => onNavigate?.('contact')}>
              <Share2 size={15} /> Facebook · Mây An Nhiên Hotel
            </button>
            <button type="button" onClick={() => onNavigate?.('contact')}>
              <Globe size={15} /> Instagram · @mayannhien.hotel
            </button>
            <button type="button" onClick={() => onNavigate?.('admin')}>
              <ShieldCheck size={15} /> Cổng Quản Trị Khách Sạn
            </button>
          </div>
        </div>
      </div>

      <div className="vh-footer-bottom">
        © 2026 Mây An Nhiên Hotel — Hệ thống Đặt phòng &amp; Quản lý Khách sạn Trực tuyến.
      </div>
    </footer>
  )
}

export default Footer
