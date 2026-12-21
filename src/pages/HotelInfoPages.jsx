// src/pages/HotelInfoPages.jsx — Các trang Tiện Nghi, Liên Hệ, Giới Thiệu (Chuẩn mẫu Vinh Hotel)
import { useState, useEffect } from 'react'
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
  Pencil,
  Plus,
  Trash2,
  X,
  Clock,
} from 'lucide-react'
import { apiFetch } from '../services/api.js'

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

const FALLBACK_CONTACT = {
  hotelName: 'Mây An Nhiên Hotel',
  description: 'Mây An Nhiên Hotel tọa lạc ngay bờ biển Mỹ Khê, thuận tiện di chuyển đến sân bay quốc tế Đà Nẵng và trung tâm thành phố.',
  address: 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng',
  checkinTime: '14:00',
  checkoutTime: '12:00',
  phones: [
    { id: 'p1', label: 'Lễ tân 24/7', number: '+84 1900 1833' },
    { id: 'p2', label: 'Đặt phòng đoàn', number: '+84 888 131 067' },
  ],
  emails: [
    { id: 'e1', label: 'Email hỗ trợ', email: 'hotro@mayannhien.vn' },
  ],
  socials: [
    { id: 's1', label: 'Facebook', url: 'https://www.facebook.com' },
    { id: 's2', label: 'Instagram', url: 'https://www.instagram.com' },
  ],
}

export function ContactPage({ onNavigate, notify, contactInfo, isAdmin, onContactSaved }) {
  const info = contactInfo || FALLBACK_CONTACT
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sendingMsg, setSendingMsg] = useState(false)
  const [inbox, setInbox] = useState([])
  const [editOpen, setEditOpen] = useState(false)
  const [editData, setEditData] = useState(info)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    if (!isAdmin) return undefined
    let active = true
    apiFetch('/api/admin/contact-messages')
      .then((res) => {
        if (active && res.ok && Array.isArray(res.data?.data)) {
          setInbox(res.data.data)
        }
      })
      .catch(() => {})
    return () => { active = false }
  }, [isAdmin])

  const handleDeleteInboxMsg = async (id) => {
    const res = await apiFetch(`/api/admin/contact-messages/${encodeURIComponent(id)}`, { method: 'DELETE' })
    if (res.ok) {
      setInbox((prev) => prev.filter((m) => m.id !== id))
      notify?.('Đã xóa tin nhắn liên hệ.')
    }
  }

  const openEditor = () => {
    setEditData({
      hotelName: info.hotelName || 'Mây An Nhiên Hotel',
      description: info.description || '',
      address: info.address || '',
      checkinTime: info.checkinTime || '14:00',
      checkoutTime: info.checkoutTime || '12:00',
      phones: Array.isArray(info.phones) ? info.phones.map((p) => ({ ...p })) : [],
      emails: Array.isArray(info.emails) ? info.emails.map((e) => ({ ...e })) : [],
      socials: Array.isArray(info.socials) ? info.socials.map((s) => ({ ...s })) : [],
    })
    setEditError('')
    setEditOpen(true)
  }

  const handleSaveContact = async (e) => {
    e.preventDefault()
    if (!isAdmin) return
    setSaving(true)
    setEditError('')
    try {
      const res = await apiFetch('/api/admin/contact-info', {
        method: 'PATCH',
        body: editData,
      })
      if (!res.ok) {
        setEditError(res.data?.error || 'Không thể lưu thông tin liên hệ.')
        return
      }
      onContactSaved?.(res.data?.data || editData)
      setEditOpen(false)
      notify?.('Đã cập nhật thông tin liên hệ khách sạn.')
    } catch {
      setEditError('Lỗi kết nối máy chủ.')
    } finally {
      setSaving(false)
    }
  }

  const handleResetContact = async () => {
    if (!isAdmin) return
    if (!window.confirm('Khôi phục toàn bộ thông tin liên hệ về mặc định ban đầu?')) return
    setSaving(true)
    setEditError('')
    try {
      const res = await apiFetch('/api/admin/contact-info', { method: 'DELETE' })
      if (!res.ok) {
        setEditError(res.data?.error || 'Không thể khôi phục mặc định.')
        return
      }
      onContactSaved?.(res.data?.data)
      setEditOpen(false)
      notify?.('Đã khôi phục thông tin liên hệ mặc định.')
    } catch {
      setEditError('Lỗi kết nối máy chủ.')
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (sendingMsg) return
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      notify?.('Vui lòng điền đầy đủ Họ tên, Email và Nội dung tin nhắn.')
      return
    }
    setSendingMsg(true)
    try {
      const res = await apiFetch('/api/contact-messages', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        },
      })
      if (!res.ok) {
        notify?.(res.data?.error || 'Không thể gửi tin nhắn. Vui lòng thử lại.')
        return
      }
      if (isAdmin && res.data?.data) {
        setInbox((prev) => [res.data.data, ...prev])
      }
      notify?.('Cảm ơn bạn đã liên hệ! Tin nhắn đã được gửi tới bộ phận lễ tân Mây An Nhiên.')
      setForm({ name: '', email: '', subject: '', message: '' })
    } finally {
      setSendingMsg(false)
    }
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
          marginTop: 16,
        }}>
          <strong style={{ color: '#0f766e', fontSize: 14 }}>
            Quyền Admin: Thêm / Sửa / Xóa thông tin liên hệ (địa chỉ, hotline, email, mạng xã hội).
          </strong>
          <button
            type="button"
            className="vh-btn-teal"
            style={{ padding: '7px 16px', fontSize: 13.5 }}
            onClick={openEditor}
          >
            <Pencil size={14} /> Chỉnh Sửa Thông Tin Liên Hệ
          </button>
        </div>
      )}

      <div className="vh-reach-grid" style={{ marginTop: 18 }}>
        <div className="vh-info-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 18 }}>Thông Tin Khách Sạn</h3>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openEditor}
                  style={{
                    border: '1px solid #2ec1ac',
                    background: 'rgba(46, 193, 172, 0.08)',
                    color: '#0f766e',
                    borderRadius: 6,
                    padding: '4px 10px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Pencil size={12} /> Sửa
                </button>
              )}
            </div>
            {info.description && (
              <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14.5, lineHeight: 1.6 }}>
                {info.description}
              </p>
            )}
            {info.address && (
              <>
                <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Địa Chỉ</h3>
                <p className="vh-contact-link" style={{ marginBottom: 10 }}>
                  <MapPin size={16} color="#2ec1ac" /> {info.address}
                </p>
              </>
            )}
            <p className="vh-contact-link" style={{ marginBottom: 14 }}>
              <Clock size={16} color="#2ec1ac" /> Nhận phòng: {info.checkinTime || '14:00'} · Trả phòng: {info.checkoutTime || '12:00'}
            </p>
            {(info.phones?.length > 0 || info.emails?.length > 0) && (
              <h3 style={{ margin: '14px 0 10px', fontSize: 16 }}>Đường Dây Nóng &amp; Email</h3>
            )}
            {(info.phones || []).map((p) => (
              <a key={p.id || p.number} className="vh-contact-link" href={`tel:${String(p.number).replace(/\s+/g, '')}`}>
                <Phone size={16} color="#2ec1ac" /> {p.number}{p.label ? ` (${p.label})` : ''}
              </a>
            ))}
            {(info.emails || []).map((em) => (
              <a key={em.id || em.email} className="vh-contact-link" href={`mailto:${em.email}`}>
                <Mail size={16} color="#2ec1ac" /> {em.email}{em.label ? ` (${em.label})` : ''}
              </a>
            ))}
          </div>

          {(info.socials || []).length > 0 && (
            <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {info.socials.map((s) => (
                <a
                  key={s.id || s.label}
                  className="vh-social-badge"
                  href={s.url && s.url !== '#' ? s.url : '#/contact'}
                  target={s.url && s.url.startsWith('http') ? '_blank' : undefined}
                  rel={s.url && s.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                  onClick={(e) => { if (!s.url || !s.url.startsWith('http')) e.preventDefault() }}
                >
                  {/facebook/i.test(s.label) ? <Share2 size={15} /> : <Globe size={15} />} {s.label}
                </a>
              ))}
            </div>
          )}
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
          <button type="submit" className="vh-btn-teal" style={{ width: '100%', minHeight: 44 }} disabled={sendingMsg}>
            <Send size={16} /> {sendingMsg ? 'Đang gửi...' : 'Gửi Tin Nhắn'}
          </button>
        </form>
      </div>

      {/* Hộp thư tin nhắn khách hàng gửi về (Chỉ Admin thấy) */}
      {isAdmin && (
        <div className="vh-info-card" style={{ marginTop: 24 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>
            Hộp Thư Tin Nhắn Khách Hàng ({inbox.length})
          </h3>
          {inbox.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>Chưa có tin nhắn liên hệ nào.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {inbox.map((m) => (
                <div
                  key={m.id}
                  style={{
                    border: '1px solid var(--border-subtle, #e2e8f0)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 14 }}>{m.name}</strong>{' '}
                    <small style={{ color: 'var(--text-muted)' }}>({m.email})</small>
                    {m.subject && <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>{m.subject}</div>}
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>{m.message}</p>
                    <small style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>{String(m.created_at || '').slice(0, 16).replace('T', ' ')}</small>
                  </div>
                  <button
                    type="button"
                    title="Xóa tin nhắn"
                    onClick={() => handleDeleteInboxMsg(m.id)}
                    style={{
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      borderRadius: 6,
                      padding: '5px 8px',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Admin Thêm / Sửa / Xóa thông tin liên hệ */}
      {isAdmin && editOpen && (
        <div className="login-overlay" role="presentation" onClick={() => setEditOpen(false)} style={{ zIndex: 1300 }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quản lý thông tin liên hệ"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-surface, #fff)',
              color: 'var(--text-primary, #1e293b)',
              width: 'min(700px, 95vw)',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: 14,
              padding: 24,
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Thêm / Sửa / Xóa Thông Tin Liên Hệ</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Đóng"
                style={{
                  border: 0,
                  background: '#f1f5f9',
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#334155',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveContact} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label className="vh-field">
                <span>Mô tả giới thiệu ở phần Liên hệ</span>
                <textarea
                  rows={2}
                  value={editData.description}
                  onChange={(e) => setEditData((d) => ({ ...d, description: e.target.value }))}
                  placeholder="Mô tả vị trí, tiện ích đi lại..."
                />
              </label>

              <label className="vh-field">
                <span>Địa chỉ khách sạn</span>
                <input
                  type="text"
                  value={editData.address}
                  onChange={(e) => setEditData((d) => ({ ...d, address: e.target.value }))}
                  placeholder="VD: Đường Võ Nguyên Giáp, Biển Mỹ Khê, Đà Nẵng"
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label className="vh-field">
                  <span>Giờ nhận phòng</span>
                  <input
                    type="text"
                    value={editData.checkinTime}
                    onChange={(e) => setEditData((d) => ({ ...d, checkinTime: e.target.value }))}
                  />
                </label>
                <label className="vh-field">
                  <span>Giờ trả phòng</span>
                  <input
                    type="text"
                    value={editData.checkoutTime}
                    onChange={(e) => setEditData((d) => ({ ...d, checkoutTime: e.target.value }))}
                  />
                </label>
              </div>

              {/* Danh sách Hotline / SĐT */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14 }}>Số điện thoại / Hotline ({editData.phones.length})</strong>
                  <button
                    type="button"
                    className="vh-btn-outline"
                    style={{ padding: '4px 10px', fontSize: 12.5 }}
                    onClick={() => setEditData((d) => ({
                      ...d,
                      phones: [...d.phones, { id: `p-${Date.now()}`, label: '', number: '' }],
                    }))}
                  >
                    <Plus size={13} /> Thêm SĐT
                  </button>
                </div>
                {editData.phones.map((p, idx) => (
                  <div key={p.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                    <input
                      type="text"
                      value={p.number}
                      placeholder="Số điện thoại (VD: +84 1900 1833)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        phones: d.phones.map((item, i) => (i === idx ? { ...item, number: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <input
                      type="text"
                      value={p.label}
                      placeholder="Nhãn (VD: Lễ tân 24/7)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        phones: d.phones.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <button
                      type="button"
                      title="Xóa SĐT này"
                      onClick={() => setEditData((d) => ({
                        ...d,
                        phones: d.phones.filter((_, i) => i !== idx),
                      }))}
                      style={{
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#dc2626',
                        borderRadius: 6,
                        width: 36,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Danh sách Email */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14 }}>Email liên hệ ({editData.emails.length})</strong>
                  <button
                    type="button"
                    className="vh-btn-outline"
                    style={{ padding: '4px 10px', fontSize: 12.5 }}
                    onClick={() => setEditData((d) => ({
                      ...d,
                      emails: [...d.emails, { id: `e-${Date.now()}`, label: '', email: '' }],
                    }))}
                  >
                    <Plus size={13} /> Thêm Email
                  </button>
                </div>
                {editData.emails.map((em, idx) => (
                  <div key={em.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                    <input
                      type="email"
                      value={em.email}
                      placeholder="Email (VD: hotro@mayannhien.vn)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        emails: d.emails.map((item, i) => (i === idx ? { ...item, email: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <input
                      type="text"
                      value={em.label}
                      placeholder="Nhãn (VD: Hỗ trợ đặt phòng)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        emails: d.emails.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <button
                      type="button"
                      title="Xóa Email này"
                      onClick={() => setEditData((d) => ({
                        ...d,
                        emails: d.emails.filter((_, i) => i !== idx),
                      }))}
                      style={{
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#dc2626',
                        borderRadius: 6,
                        width: 36,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Danh sách Mạng xã hội */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14 }}>Mạng xã hội / Kênh liên hệ ({editData.socials.length})</strong>
                  <button
                    type="button"
                    className="vh-btn-outline"
                    style={{ padding: '4px 10px', fontSize: 12.5 }}
                    onClick={() => setEditData((d) => ({
                      ...d,
                      socials: [...d.socials, { id: `s-${Date.now()}`, label: '', url: '' }],
                    }))}
                  >
                    <Plus size={13} /> Thêm kênh
                  </button>
                </div>
                {editData.socials.map((s, idx) => (
                  <div key={s.id || idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                    <input
                      type="text"
                      value={s.label}
                      placeholder="Tên kênh (VD: Facebook, Zalo)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        socials: d.socials.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <input
                      type="text"
                      value={s.url}
                      placeholder="Đường dẫn (https://...)"
                      onChange={(e) => setEditData((d) => ({
                        ...d,
                        socials: d.socials.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item)),
                      }))}
                      style={{ height: 36, borderRadius: 6, border: '1px solid #cbd5e1', padding: '0 10px' }}
                    />
                    <button
                      type="button"
                      title="Xóa kênh này"
                      onClick={() => setEditData((d) => ({
                        ...d,
                        socials: d.socials.filter((_, i) => i !== idx),
                      }))}
                      style={{
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#dc2626',
                        borderRadius: 6,
                        width: 36,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {editError && <p className="login-error" role="alert" style={{ margin: 0 }}>{editError}</p>}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleResetContact}
                  disabled={saving}
                  style={{
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    borderRadius: 6,
                    padding: '8px 14px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Khôi phục mặc định
                </button>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="vh-btn-outline" onClick={() => setEditOpen(false)} disabled={saving}>
                    Hủy
                  </button>
                  <button type="submit" className="vh-btn-teal" disabled={saving} style={{ padding: '8px 22px' }}>
                    {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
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
