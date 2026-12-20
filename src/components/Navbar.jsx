// src/components/Navbar.jsx — Thanh điều hướng dọc bên trái (Vertical Sidebar) + Thanh tiện ích trên
import { useEffect, useRef, useState } from 'react'
import {
  Home,
  BedDouble,
  Sparkles,
  Wifi,
  Phone,
  Info,
  ChevronDown,
  ReceiptText,
  Bot,
  Sun,
  Moon,
  Bell,
  CheckCheck,
  CreditCard,
  XCircle,
  QrCode,
  User,
  FileText,
  Shield,
  LogOut,
  Wallet,
  Menu,
  X,
} from 'lucide-react'
import { apiFetch } from '../services/api.js'
import { useRealtime } from '../realtime/RealtimeContext.jsx'

const MAIN_NAV_LINKS = [
  { id: 'home', label: 'Trang Chủ', Icon: Home },
  { id: 'hotel', label: 'Phòng', Icon: BedDouble },
  { id: 'facilities', label: 'Tiện Nghi', Icon: Wifi },
  { id: 'contact', label: 'Liên Hệ', Icon: Phone },
  { id: 'about', label: 'Giới Thiệu', Icon: Info },
  { id: 'ai-chat', label: 'Trợ Lý AI PDF', Icon: Bot, isAi: true },
  { id: 'ai-planner', label: 'Lịch Trình AI', Icon: Sparkles, isAi: true },
  { id: 'bookings', label: 'Phòng Đã Đặt', Icon: ReceiptText },
]

function formatTime(iso) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000)
    if (diffSec < 60) return 'Vừa xong'
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`
    return `${d.getDate()}/${d.getMonth() + 1}`
  } catch {
    return ''
  }
}

function getNotifIcon(type) {
  switch (type) {
    case 'booking': return <ReceiptText size={16} strokeWidth={1.8} />
    case 'payment': return <CreditCard size={16} strokeWidth={1.8} />
    case 'promo': return <Sparkles size={16} strokeWidth={1.8} />
    case 'cancel': return <XCircle size={16} strokeWidth={1.8} />
    default: return <Bell size={16} strokeWidth={1.8} />
  }
}

export function NotificationBell({ session, onNavigate }) {
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const popoverRef = useRef(null)
  const { subscribe } = useRealtime()

  const loadNotifications = async () => {
    if (!session) return
    try {
      const res = await apiFetch('/api/notifications?limit=20')
      if (res.ok && res.data) {
        setItems(res.data.items || [])
        setUnread(res.data.unreadCount || 0)
      }
    } catch { /* ignore */ }
  }

  useEffect(() => {
    const timer = setTimeout(() => loadNotifications(), 0)
    return () => clearTimeout(timer)
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!subscribe) return
    const unsub = subscribe('notification:new', (payload) => {
      const notif = payload?.data?.notification || payload?.notification
      if (notif) {
        setItems((prev) => [notif, ...prev])
        setUnread((prev) => prev + 1)
      }
    })
    return () => unsub?.()
  }, [subscribe])

  useEffect(() => {
    function handleClickOutside(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const markAllAsRead = async () => {
    try {
      const res = await apiFetch('/api/notifications/read-all', { method: 'PATCH' })
      if (res.ok) {
        setUnread(0)
        setItems((prev) => prev.map((item) => ({ ...item, is_read: 1 })))
      }
    } catch { /* ignore */ }
  }

  const handleItemClick = async (notif) => {
    if (!notif.is_read) {
      apiFetch(`/api/notifications/${notif.id}/read`, { method: 'PATCH' }).catch(() => {})
      setUnread((prev) => Math.max(0, prev - 1))
      setItems((prev) => prev.map((item) => (item.id === notif.id ? { ...item, is_read: 1 } : item)))
    }
    setOpen(false)
    if (notif.link) onNavigate(notif.link)
  }

  return (
    <div className="notif-wrapper" ref={popoverRef}>
      <button
        type="button"
        className="notif-btn"
        onClick={() => setOpen(!open)}
        title="Thông báo hệ thống"
        aria-label="Xem thông báo"
      >
        <Bell size={18} strokeWidth={2} />
        {unread > 0 && (
          <span className="notif-badge">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>

      {open && (
        <div className="notif-popover">
          <div className="notif-header">
            <h4>Thông báo</h4>
            {unread > 0 && (
              <button type="button" className="notif-mark-all" onClick={markAllAsRead}>
                <CheckCheck size={15} strokeWidth={1.8} />
                <span>Đã đọc tất cả</span>
              </button>
            )}
          </div>
          <div className="notif-list">
            {items.length === 0 ? (
              <div className="notif-empty">Chưa có thông báo nào</div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`notif-item ${item.is_read ? 'read' : 'unread'}`}
                  onClick={() => handleItemClick(item)}
                >
                  <span className="notif-icon">{getNotifIcon(item.type)}</span>
                  <div className="notif-content">
                    <strong className="notif-title">{item.title}</strong>
                    <p className="notif-msg">{item.message}</p>
                    <small className="notif-time">{formatTime(item.created_at)}</small>
                  </div>
                  {!item.is_read && <span className="notif-dot" />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function UserAccountMenu({ session, onNavigate, onLogout }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const roleLabel = session.role === 'admin' ? 'Quản trị viên' : session.role === 'staff' ? 'Lễ tân' : 'Thành viên'
  const roleBadgeClass = session.role === 'admin' ? 'role-admin' : session.role === 'staff' ? 'role-staff' : 'role-user'

  return (
    <div className="account-dropdown-wrap" ref={menuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="account-trigger-btn"
        onClick={() => setOpen(!open)}
        title="Tài khoản cá nhân"
        aria-expanded={open}
      >
        <span className="account-avatar">
          {session.avatarUrl ? (
            <img
              src={session.avatarUrl}
              alt={session.name}
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            session.name ? session.name.charAt(0).toUpperCase() : 'U'
          )}
        </span>
        <span className="account-name">{session.name}</span>
        <span className="account-caret" style={{ display: 'inline-flex', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
          <ChevronDown size={15} strokeWidth={2} />
        </span>
      </button>

      {open && (
        <div className="account-dropdown-menu">
          <div className="account-dropdown-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span className="account-avatar" style={{ width: '36px', height: '36px', fontSize: '15px' }}>
                {session.avatarUrl ? (
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  session.name ? session.name.charAt(0).toUpperCase() : 'U'
                )}
              </span>
              <div style={{ overflow: 'hidden' }}>
                <b style={{ display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{session.name}</b>
                <small style={{ display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{session.email}</small>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className={`account-role-pill ${roleBadgeClass}`}>{roleLabel}</span>
            </div>
          </div>
          <div className="account-dropdown-divider" />
          <button type="button" className="account-menu-item" onClick={() => { setOpen(false); onNavigate('profile') }}>
            <User size={16} strokeWidth={1.8} />
            <span>Hồ Sơ Cá Nhân</span>
          </button>
          <button type="button" className="account-menu-item" onClick={() => { setOpen(false); onNavigate('bookings') }}>
            <FileText size={16} strokeWidth={1.8} />
            <span>Phòng Đã Đặt</span>
          </button>
          <button type="button" className="account-menu-item" onClick={() => { setOpen(false); onNavigate('profile') }}>
            <Wallet size={16} strokeWidth={1.8} />
            <span>Ví &amp; Giao Dịch</span>
          </button>
          {(session.role === 'staff' || session.role === 'admin') && (
            <button type="button" className="account-menu-item" onClick={() => { setOpen(false); onNavigate('staff/scanner') }}>
              <QrCode size={16} strokeWidth={1.8} />
              <span>Quét QR Check-in</span>
            </button>
          )}
          {session.role === 'admin' && (
            <button type="button" className="account-menu-item" onClick={() => { setOpen(false); onNavigate('admin') }}>
              <Shield size={16} strokeWidth={1.8} />
              <span>Quản Trị Hệ Thống</span>
            </button>
          )}
          <div className="account-dropdown-divider" />
          <button type="button" className="account-menu-item logout" onClick={() => { setOpen(false); onLogout() }}>
            <LogOut size={16} strokeWidth={1.8} />
            <span>Đăng Xuất</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function Navbar({
  page,
  setPage,
  session,
  theme,
  toggleTheme,
  scrolled,
  onOpenLogin,
  onOpenRegister,
  onLogout,
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleNav = (id) => {
    setMobileOpen(false)
    setPage(id)
  }

  return (
    <>
      {/* Backdrop cho mobile khi mở menu dọc */}
      {mobileOpen && (
        <div
          className="vh-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          role="presentation"
        />
      )}

      {/* THANH ĐIỀU HƯỚNG DỌC BÊN TRÁI (VERTICAL SIDEBAR) */}
      <aside className={`vh-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Thanh điều hướng dọc">
        <div className="vh-sidebar-head">
          <button
            type="button"
            className="vh-brand"
            onClick={() => handleNav('home')}
            aria-label="Về trang chủ Mây An Nhiên Hotel"
          >
            Mây An Nhiên
          </button>
          <button
            type="button"
            className="vh-sidebar-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="vh-vnav" aria-label="Danh mục chính">
          {MAIN_NAV_LINKS.map((item) => {
            const NavIcon = item.Icon
            const isActive =
              page === item.id ||
              (item.id === 'hotel' && (page === 'rooms' || page === 'checkout-hotel'))
            return (
              <button
                type="button"
                key={item.id}
                className={`vh-vnav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                <NavIcon
                  size={17}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  color={item.isAi ? '#2ec1ac' : undefined}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            )
          })}

          {session && (session.role === 'staff' || session.role === 'admin') && (
            <>
              <div className="vh-vnav-divider" />
              <button
                type="button"
                className={`vh-vnav-item ${page === 'staff/scanner' ? 'active' : ''}`}
                onClick={() => handleNav('staff/scanner')}
              >
                <QrCode size={17} strokeWidth={1.8} />
                <span>Lễ Tân / Check-in</span>
              </button>
              {session.role === 'admin' && (
                <button
                  type="button"
                  className="vh-vnav-item"
                  onClick={() => handleNav('admin')}
                >
                  <Shield size={17} strokeWidth={1.8} />
                  <span>Quản Trị Admin</span>
                </button>
              )}
            </>
          )}
        </nav>

        <div className="vh-sidebar-foot">
          <div className="vh-sidebar-hotline">
            <Phone size={14} color="#2ec1ac" />
            <span>Hỗ trợ 24/7: <b>1900 1833</b></span>
          </div>
        </div>
      </aside>

      {/* THANH TIỆN ÍCH PHÍA TRÊN (TOP HEADER BAR) */}
      <header className={`vh-header vh-topbar-only ${scrolled ? 'scrolled' : ''}`}>
        <div className="vh-header-inner">
          <div className="vh-header-left">
            <button
              type="button"
              className="vh-mobile-menu-btn"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở thanh điều hướng"
              aria-expanded={mobileOpen}
            >
              <Menu size={20} />
            </button>
            <button
              type="button"
              className="vh-brand vh-mobile-brand"
              onClick={() => handleNav('home')}
            >
              Mây An Nhiên
            </button>
            <span className="vh-topbar-subtitle">
              Hệ thống Đặt phòng &amp; Quản lý Khách sạn Trực tuyến
            </span>
          </div>

          <div className="vh-header-right">
            <button
              type="button"
              className="vh-icon-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              aria-label="Chuyển chế độ sáng tối"
            >
              {theme === 'dark' ? <Sun size={17} strokeWidth={1.9} /> : <Moon size={17} strokeWidth={1.9} />}
            </button>

            {session ? (
              <>
                <NotificationBell
                  session={session}
                  onNavigate={(link) => {
                    if (link === '#/bookings') handleNav('bookings')
                    else if (link === '#/profile') handleNav('profile')
                    else if (link?.startsWith('#/')) handleNav(link.slice(2))
                  }}
                />
                <UserAccountMenu
                  session={session}
                  onNavigate={handleNav}
                  onLogout={onLogout}
                />
              </>
            ) : (
              <div className="vh-auth-btns">
                <button type="button" className="vh-btn-outline" onClick={onOpenLogin}>
                  Đăng Nhập
                </button>
                <button type="button" className="vh-btn-outline" onClick={onOpenRegister}>
                  Đăng Ký
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  )
}

export default Navbar
