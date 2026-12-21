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

export function Footer({ onNavigate, contactInfo }) {
  const firstPhone = contactInfo?.phones?.[0]?.number || '1900 1833'
  const firstEmail = contactInfo?.emails?.[0]?.email || 'hotro@mayannhien.vn'
  const address = contactInfo?.address || 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Đà Nẵng'
  return (
    <footer className="vh-footer">
      <div className="vh-footer-grid">
        <div>
          <h3 className="vh-footer-brand">Mây An Nhiên</h3>
          <p>
            Khách sạn Mây An Nhiên Hotel mang đến không gian nghỉ dưỡng tinh tế bên bờ biển Mỹ Khê,
            phòng ốc tiện nghi chuẩn 5 sao, thủ tục nhận phòng nhanh chóng và dịch vụ chăm sóc
            khách hàng tận tâm 24/7.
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
            <a href={`tel:${String(firstPhone).replace(/\s+/g, '')}`}>
              <Phone size={15} /> {firstPhone}
            </a>
            <a href={`mailto:${firstEmail}`}>
              <Mail size={15} /> {firstEmail}
            </a>
            <button type="button" onClick={() => onNavigate?.('contact')}>
              <MapPin size={15} /> {address}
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
