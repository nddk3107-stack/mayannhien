import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Building2,
  Lock,
  MapPin,
  ReceiptText,
  X,
} from 'lucide-react'
import './styles/App.css'
import './styles/hotel-theme.css'
import { CatalogCtx } from './data/CatalogContext.js'
import {
  hotels,
  promos,
  localRooms,
  defaultDepart,
  defaultReturn,
  todayISO,
  pageFromHash,
  loadBookings,
  loadSession,
  loadTraveler,
  loadHotelSelection,
  loadRoomSelection,
  bookingsKey,
  syncedBookingsKey,
  legacyImportedKey,
  HOTEL_SEL_KEY,
  ROOM_SEL_KEY,
  TRAVELER_KEY,
} from './data/constants.js'
import { API_BASE, apiFetch, apiPatch } from './services/api.js'
import { useRealtime } from './realtime/RealtimeContext.jsx'

// UI Components
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import MobileBottomNav from './components/MobileBottomNav.jsx'
import PwaInstallBanner from './components/PwaInstallBanner.jsx'
import { LoginModal, RegisterModal } from './components/AuthModals.jsx'
import SepayModal from './components/SepayModal.jsx'
import HotelReviews from './components/HotelReviews.jsx'
import { PageHero, SkeletonList, TrustInfoModal } from './components/SharedUI.jsx'

// Pages
import HomePage from './pages/HomePage.jsx'
import HotelPage from './pages/HotelPage.jsx'
import RoomsPage from './pages/RoomsPage.jsx'
import HotelCheckoutPage from './pages/HotelCheckoutPage.jsx'
import BookingsPage from './pages/BookingsPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import AdminApp from './pages/Admin.jsx'
import AiPlannerPage from './pages/AiPlannerPage.jsx'
import AiPdfChatPage from './pages/AiPdfChatPage.jsx'
import StaffScannerPage from './pages/StaffScannerPage.jsx'
import { FacilitiesPage, ContactPage, AboutPage } from './pages/HotelInfoPages.jsx'
import FloatingAiWidget from './components/FloatingAiWidget.jsx'
import AdminRoomModal from './components/AdminRoomModal.jsx'

export default function App() {
  const [page, setPage] = useState(() => pageFromHash())
  const [service, setService] = useState('hotel')
  const [tripType, setTripType] = useState('Lưu trú')
  const [keyword, setKeyword] = useState('')
  const [promo, setPromo] = useState(promos[0])
  const [passengers, setPassengers] = useState(2)
  const [toast, setToast] = useState('')
  const [filters, setFilters] = useState({ promoOnly: false, freeCancel: false, highRating: false, central: false, maxPrice: 5000000 })
  const [dates, setDates] = useState({ depart: defaultDepart, ret: defaultReturn })
  const [appliedSearch, setAppliedSearch] = useState(null)
  const toastTimer = useRef(null)
  const [bookings, setBookings] = useState(() => loadBookings(bookingsKey(loadSession()?.email)))
  const [traveler, setTraveler] = useState(loadTraveler)
  const [session, setSession] = useState(loadSession)
  const [loginOpen, setLoginOpen] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [trustModal, setTrustModal] = useState(null)
  const [reviewModalHotel, setReviewModalHotel] = useState(null)
  const [sepayBooking, setSepayBooking] = useState(null)
  const [adminRoomModal, setAdminRoomModal] = useState({ open: false, mode: 'create', room: null })
  const [selectedHotelId, setSelectedHotelId] = useState(loadHotelSelection)
  const [selectedRoomIds, setSelectedRoomIds] = useState(loadRoomSelection)
  const [catalog, setCatalog] = useState({ hotels, promos, rooms: localRooms })
  const [catalogStatus, setCatalogStatus] = useState('loading')
  const [catalogNonce, setCatalogNonce] = useState(0)

  // Chế độ sáng / tối (mặc định giao diện Sáng mộc mạc theo chuẩn website khách sạn)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('mayan_theme') || 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('mayan_theme', theme)
    } catch {
      // storage blocked
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme((curr) => {
      const next = curr === 'dark' ? 'light' : 'dark'
      notify(next === 'dark' ? 'Đã chuyển sang giao diện Tối' : 'Đã chuyển sang giao diện Sáng')
      return next
    })
  }

  // Hiệu ứng thanh Header bám dính khi cuộn trang
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Đóng Modal bằng phím ESC và scroll lock
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLoginOpen(false)
        setRegisterOpen(false)
        setTrustModal(null)
        setReviewModalHotel(null)
        setSepayBooking(null)
      }
    }
    const isModalOpen = loginOpen || registerOpen || Boolean(trustModal) || Boolean(reviewModalHotel) || Boolean(sepayBooking)
    if (isModalOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleKeyDown)
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [loginOpen, registerOpen, trustModal, reviewModalHotel, sepayBooking])

  const { subscribe } = useRealtime()

  // Lắng nghe sự kiện Real-Time
  useEffect(() => {
    const unsubBookingUpdated = subscribe('booking:updated', ({ booking }) => {
      if (!booking?.code) return
      setBookings((prev) =>
        prev.map((b) => (b.code === booking.code ? { ...b, ...booking } : b)),
      )
      notify(`Đơn ${booking.code} vừa được cập nhật: ${booking.status}`)
    })

    const unsubBookingCancelled = subscribe('booking:cancelled', ({ code }) => {
      if (!code) return
      setBookings((prev) =>
        prev.map((b) => (b.code === code ? { ...b, status: 'Đã hủy' } : b)),
      )
      notify(`Đơn ${code} đã bị hủy`)
    })

    const unsubCatalog = subscribe('catalog:updated', () => {
      setCatalogNonce((n) => n + 1)
    })

    const unsubAvatar = subscribe('user:avatar:updated', (payload) => {
      const data = payload?.data || payload
      if (data && (Number(data.userId) === Number(session?.id) || !data.userId)) {
        setSession((prev) => (prev ? { ...prev, avatarUrl: data.avatarUrl || '' } : prev))
      }
    })

    return () => {
      unsubBookingUpdated()
      unsubBookingCancelled()
      unsubCatalog()
      unsubAvatar?.()
    }
  }, [subscribe, session?.id])

  useEffect(() => {
    try {
      if (session?.email) {
        localStorage.setItem(syncedBookingsKey(session.email), JSON.stringify(bookings))
      }
    } catch {
      // storage quota
    }
  }, [bookings, session])

  useEffect(() => {
    localStorage.setItem(TRAVELER_KEY, JSON.stringify(traveler))
  }, [traveler])

  useEffect(() => {
    localStorage.setItem('may-an-nhien-session', JSON.stringify(session))
    if (!session) localStorage.removeItem('may-an-nhien-session')
  }, [session])

  useEffect(() => {
    if (selectedHotelId) sessionStorage.setItem(HOTEL_SEL_KEY, JSON.stringify(selectedHotelId))
    else sessionStorage.removeItem(HOTEL_SEL_KEY)
  }, [selectedHotelId])

  useEffect(() => {
    if (selectedRoomIds) sessionStorage.setItem(ROOM_SEL_KEY, JSON.stringify(selectedRoomIds))
    else sessionStorage.removeItem(ROOM_SEL_KEY)
  }, [selectedRoomIds])

  const roomsSource = (Array.isArray(catalog.rooms) && catalog.rooms.length > 0) ? catalog.rooms : localRooms
  const roomSelection = useMemo(() => {
    if (!selectedRoomIds) return null
    const hotel = catalog.hotels.find((h) => h.id === selectedRoomIds.hotelId)
    const room = roomsSource.find((r) => r.id === selectedRoomIds.roomId)
    if (!hotel || !room || room.hotelId !== hotel.id) return null
    return { hotel, room }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoomIds, catalog])

  const selectedHotel = useMemo(
    () => catalog.hotels.find((h) => h.id === selectedHotelId) || null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedHotelId, catalog],
  )

  const selectedHotelRooms = useMemo(() => {
    const rooms = roomsSource.filter((r) => r.hotelId === selectedHotelId)
    if (!selectedRoomIds?.roomId) return rooms
    const picked = roomsSource.find((r) => r.id === selectedRoomIds.roomId)
    if (!picked) return rooms
    const others = roomsSource.filter((r) => r.id !== picked.id)
    return [picked, ...others]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotelId, selectedRoomIds, catalog])

  useEffect(() => {
    const onRouteChange = () => setPage(pageFromHash())
    window.addEventListener('hashchange', onRouteChange)
    window.addEventListener('popstate', onRouteChange)
    return () => {
      window.removeEventListener('hashchange', onRouteChange)
      window.removeEventListener('popstate', onRouteChange)
    }
  }, [])

  useEffect(() => {
    if (page === 'admin') return
    const target = `#/${page}`
    if (window.location.hash !== target) {
      window.location.hash = target
    }
  }, [page])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 5000)
    fetch(`${API_BASE}/api/catalog`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json()
      })
      .then((data) => {
        if (!active) return
        if (Array.isArray(data?.hotels) && data.hotels.length > 0) {
          setCatalog({
            hotels: data.hotels,
            promos: Array.isArray(data.promos) && data.promos.length > 0 ? data.promos : promos,
            rooms: Array.isArray(data.rooms) && data.rooms.length > 0 ? data.rooms : localRooms,
          })
        }
        setCatalogStatus('ready')
      })
      .catch(() => {
        if (active) setCatalogStatus('error')
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [catalogNonce])

  useEffect(() => {
    setReviewModalHotel(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    const titles = {
      home: 'Mây An Nhiên Hotel - Đặt phòng Khách sạn & Nghỉ dưỡng',
      hotel: 'Phòng Của Chúng Tôi - Mây An Nhiên Hotel',
      rooms: 'Chi Tiết Phòng - Mây An Nhiên Hotel',
      'checkout-hotel': 'Xác Nhận Đặt Phòng - Mây An Nhiên Hotel',
      facilities: 'Tiện Nghi - Mây An Nhiên Hotel',
      contact: 'Liên Hệ - Mây An Nhiên Hotel',
      about: 'Giới Thiệu - Mây An Nhiên Hotel',
      bookings: 'Phòng Đã Đặt - Mây An Nhiên Hotel',
      profile: 'Hồ Sơ Cá Nhân - Mây An Nhiên Hotel',
      'ai-planner': 'Lập Lịch Trình AI - Mây An Nhiên Hotel',
      'ai-chat': 'Trợ Lý AI PDF & Khách Sạn - Mây An Nhiên Hotel',
      'staff/scanner': 'Lễ Tân & Check-in - Mây An Nhiên Hotel',
      admin: 'Quản Trị Hệ Thống - Mây An Nhiên Hotel',
      notfound: 'Mây An Nhiên Hotel',
    }
    document.title = titles[page] || 'Mây An Nhiên'
  }, [page])

  const catalogValue = useMemo(
    () => ({
      catalog,
      catalogStatus,
      retryCatalog: () => {
        setCatalogStatus('loading')
        setCatalogNonce((nonce) => nonce + 1)
      },
    }),
    [catalog, catalogStatus],
  )

  const notify = (message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2800)
  }

  const openRooms = (hotel) => {
    if (!hotel?.id) {
      setPage('hotel')
      return
    }
    setSelectedHotelId(hotel.id)
    setPage('rooms')
  }

  const chooseItem = (item) => {
    openRooms(item)
  }

  const openRoomDetail = (hotel, room) => {
    const targetHotel = hotel || catalog.hotels[0]
    if (targetHotel?.id) setSelectedHotelId(targetHotel.id)
    if (room?.id && targetHotel?.id) {
      setSelectedRoomIds({ hotelId: targetHotel.id, roomId: room.id })
    }
    setPage('rooms')
  }

  const openRoomCheckout = (hotel, room) => {
    const targetHotel = hotel || catalog.hotels[0]
    setSelectedHotelId(targetHotel.id)
    setSelectedRoomIds({ hotelId: targetHotel.id, roomId: room.id })
    setPage('checkout-hotel')
    notify(`Đã chọn ${room.name}. Vui lòng kiểm tra thông tin xác nhận đặt phòng.`)
  }

  const quickBookHotel = (hotel) => {
    if (!hotel?.id) {
      setPage('hotel')
      return
    }
    const hotelRooms = roomsSource.filter((r) => r.hotelId === hotel.id)
    if (hotelRooms.length > 0) {
      openRoomCheckout(hotel, hotelRooms[0])
    } else {
      openRooms(hotel)
    }
  }

  const clearRoomSelection = () => {
    setSelectedRoomIds(null)
    setSelectedHotelId(null)
  }

  const submitSearch = (event) => {
    if (event?.preventDefault) event.preventDefault()
    const trimmed = keyword.trim()
    if (!dates.depart || dates.depart < todayISO) {
      notify('Ngày nhận phòng phải từ hôm nay trở về sau.')
      return
    }
    if (!dates.ret || dates.ret <= dates.depart) {
      notify('Ngày trả phòng phải sau ngày nhận phòng. Vui lòng chọn lại.')
      return
    }
    setAppliedSearch({ keyword: trimmed, service: 'hotel', tripType: 'Lưu trú', dates, passengers })
    setPage('hotel')
    notify(trimmed ? `Đang tìm hạng phòng "${trimmed}"` : 'Đang hiển thị tất cả hạng phòng còn trống.')
  }

  const refreshBookings = async (email = session?.email) => {
    if (!email) return []
    const res = await apiFetch('/api/bookings')
    if (!res.ok) return []
    const list = Array.isArray(res.data?.bookings) ? res.data.bookings : []
    setBookings(list)
    return list
  }

  const migrateLegacyBookings = async (email) => {
    if (!email) return
    try {
      if (localStorage.getItem(legacyImportedKey(email)) !== null) return
      const raw = localStorage.getItem(bookingsKey(email))
      const parsed = raw ? JSON.parse(raw) : []
      if (!Array.isArray(parsed) || parsed.length === 0) {
        localStorage.setItem(legacyImportedKey(email), '0')
        return
      }
      const res = await apiFetch('/api/bookings/import', { method: 'POST', body: { bookings: parsed } })
      if (res.ok) localStorage.setItem(legacyImportedKey(email), String(res.data?.imported ?? 0))
    } catch {
      // offline
    }
  }

  useEffect(() => {
    const email = session?.email
    if (!email || session?.offline) return undefined
    let active = true
    ;(async () => {
      const res = await apiFetch('/api/auth/me')
      if (!active) return
      if (res.networkError || res.status >= 500 || res.status === 0) return
      if (res.status === 401 || res.status === 403) {
        setSession(null)
        setBookings([])
        return
      }
      if (!res.ok) return
      const user = res.data?.user
      if (user) {
        setSession((current) =>
          current
            ? {
                ...current,
                name: user.name,
                role: user.role,
                avatarUrl: user.avatarUrl || user.avatar_url || '',
              }
            : current,
        )
      }
      await migrateLegacyBookings(email)
      await refreshBookings(email)
    })()
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.email])

  useEffect(() => {
    if (page === 'bookings' && session?.email) refreshBookings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, session?.email])

  const logout = () => {
    setSession(null)
    setBookings([])
    notify('Bạn đã đăng xuất.')
    apiFetch('/api/auth/logout', { method: 'POST' })
  }

  const handleLogin = async (mail, password) => {
    setBookings([])
    const res = await apiFetch('/api/auth/login', { method: 'POST', body: { email: mail, password } })
    if (res.networkError) {
      const offlineSession = { email: mail, name: mail.split('@')[0], at: Date.now(), offline: true }
      setSession(offlineSession)
      setLoginOpen(false)
      notify(`Xin chào ${offlineSession.name}! (Chế độ ngoại tuyến)`)
      return null
    }
    if (!res.ok) return res.data?.error || 'Đăng nhập không thành công. Vui lòng thử lại.'
    const user = res.data.user
    const nextSession = { email: user.email, name: user.name, role: user.role, at: Date.now() }
    setSession(nextSession)
    setLoginOpen(false)
    notify(`Xin chào ${nextSession.name}! Bạn đã đăng nhập.`)
    await migrateLegacyBookings(nextSession.email)
    await refreshBookings(nextSession.email)
    return null
  }

  const handleRegister = async (data) => {
    const { email, name, phone, password } = data
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { email, name, phone, password },
    })
    if (!res.ok) return res.data?.error || 'Đăng ký thất bại.'
    const user = res.data?.user
    if (!user) return 'Đăng ký thất bại.'
    const nextSession = { email: user.email, name: user.name, role: user.role, at: Date.now() }
    setSession(nextSession)
    setRegisterOpen(false)
    notify(`Chào mừng ${nextSession.name}! Bạn đã đăng ký và đăng nhập.`)
    await migrateLegacyBookings(nextSession.email)
    await refreshBookings(nextSession.email)
    return null
  }

  const handleGoogleCredential = async (credential) => {
    setBookings([])
    const res = await apiFetch('/api/auth/google', {
      method: 'POST',
      body: { credential },
    })
    if (res.networkError) return 'Không kết nối được máy chủ. Vui lòng thử lại.'
    if (!res.ok) return res.data?.error || 'Đăng nhập Google không thành công.'
    const user = res.data.user
    const nextSession = {
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl || user.avatar_url || '',
      provider: 'google',
      at: Date.now(),
    }
    setSession(nextSession)
    setLoginOpen(false)
    setRegisterOpen(false)
    notify(`Xin chào ${nextSession.name}! Đăng nhập bằng Google thành công.`)
    await migrateLegacyBookings(nextSession.email)
    await refreshBookings(nextSession.email)
    return null
  }

  const isAdmin = session?.role === 'admin'

  const openAdminAddRoom = () => {
    setAdminRoomModal({ open: true, mode: 'create', room: null })
  }

  const openAdminEditRoom = (room) => {
    if (!room) return
    setAdminRoomModal({ open: true, mode: 'edit', room })
  }

  const handleAdminDeleteRoom = async (room) => {
    if (!room?.id) return
    const confirmed = window.confirm(`Bạn có chắc muốn xóa (ngừng kinh doanh) phòng "${room.name}"?`)
    if (!confirmed) return
    const res = await apiFetch(`/api/admin/rooms/${encodeURIComponent(room.id)}`, { method: 'DELETE' })
    if (!res.ok) {
      notify(res.data?.error || 'Không thể xóa phòng.')
      return
    }
    notify(`Đã xóa phòng "${room.name}".`)
    setCatalogNonce((n) => n + 1)
  }

  const handleSocialLogin = async ({ provider, email, name }) => {
    setBookings([])
    const res = await apiFetch('/api/auth/social', {
      method: 'POST',
      body: { provider, email, name },
    })
    if (res.networkError || res.status >= 500) {
      const offlineSession = { email, name: name || email.split('@')[0], provider, at: Date.now(), offline: true }
      setSession(offlineSession)
      setLoginOpen(false)
      setRegisterOpen(false)
      notify(`Xin chào ${offlineSession.name}! Đăng nhập bằng ${provider === 'google' ? 'Google' : 'Facebook'} thành công.`)
      return null
    }
    if (!res.ok) return res.data?.error || 'Đăng nhập liên kết không thành công.'
    const user = res.data.user
    const nextSession = { email: user.email, name: user.name, role: user.role, provider, at: Date.now() }
    setSession(nextSession)
    setLoginOpen(false)
    setRegisterOpen(false)
    notify(`Xin chào ${nextSession.name}! Đăng nhập bằng ${provider === 'google' ? 'Google' : 'Facebook'} thành công.`)
    await migrateLegacyBookings(nextSession.email)
    await refreshBookings(nextSession.email)
    return null
  }

  const handlePhoneLogin = async ({ phone, otp, name }) => {
    setBookings([])
    const res = await apiFetch('/api/auth/phone', {
      method: 'POST',
      body: { phone, otp, name },
    })
    if (res.networkError || res.status >= 500) {
      const digits = phone.replace(/\D/g, '')
      const offlineSession = {
        email: `sdt_${digits}@mayan.vn`,
        name: name || `Khách ${digits.slice(-4)}`,
        phone,
        provider: 'phone',
        at: Date.now(),
        offline: true,
      }
      setSession(offlineSession)
      setLoginOpen(false)
      setRegisterOpen(false)
      notify(`Xin chào ${offlineSession.name}! Xác thực SĐT thành công.`)
      return null
    }
    if (!res.ok) return res.data?.error || 'Xác thực số điện thoại thất bại.'
    const user = res.data.user
    const nextSession = { email: user.email, name: user.name, role: user.role, phone, provider: 'phone', at: Date.now() }
    setSession(nextSession)
    setLoginOpen(false)
    setRegisterOpen(false)
    notify(`Xin chào ${nextSession.name}! Đăng nhập bằng SĐT thành công.`)
    await migrateLegacyBookings(nextSession.email)
    await refreshBookings(nextSession.email)
    return null
  }

  const requireLogin = () => {
    setLoginOpen(true)
    notify('Vui lòng đăng nhập để tiếp tục thanh toán.')
  }

  const requireLoginForBookings = () => {
    setLoginOpen(true)
    notify('Vui lòng đăng nhập để xem đặt chỗ của bạn.')
  }

  if (page === 'admin') {
    return <AdminApp onExit={() => setPage('home')} />
  }

  if (page === 'staff/scanner') {
    return (
      <StaffScannerPage
        session={session}
        onNavigate={(p) => setPage(p)}
      />
    )
  }

  return (
    <CatalogCtx.Provider value={catalogValue}>
      <div className={`app-shell theme-${theme}`} data-theme={theme}>
        {toast && <div className="toast">{toast}</div>}

        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          onLogin={handleLogin}
          onSocialLogin={handleSocialLogin}
          onGoogleCredential={handleGoogleCredential}
          onPhoneLogin={handlePhoneLogin}
          onSwitchToRegister={() => { setLoginOpen(false); setRegisterOpen(true) }}
        />
        <AdminRoomModal
          open={adminRoomModal.open}
          mode={adminRoomModal.mode}
          room={adminRoomModal.room}
          defaultHotelId={catalog.hotels[0]?.id || 'hotel-1'}
          hotels={catalog.hotels}
          onClose={() => setAdminRoomModal({ open: false, mode: 'create', room: null })}
          onSaved={() => setCatalogNonce((n) => n + 1)}
          notify={notify}
        />
        <RegisterModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onRegister={handleRegister}
          onGoogleCredential={handleGoogleCredential}
          onSwitchToLogin={() => { setRegisterOpen(false); setLoginOpen(true) }}
        />
        <TrustInfoModal activeModal={trustModal} onClose={() => setTrustModal(null)} />
        <SepayModal
          isOpen={Boolean(sepayBooking)}
          booking={sepayBooking}
          onClose={() => setSepayBooking(null)}
          onSuccess={(updated) => {
            if (updated?.code) {
              setBookings((current) => current.map((b) => (b.code === updated.code ? { ...b, ...updated, status: 'Đã thanh toán', payment_status: 'paid' } : b)))
            }
          }}
          notify={notify}
        />
        {reviewModalHotel && (
          <div className="login-overlay" onClick={() => setReviewModalHotel(null)} role="presentation">
            <div className="review-modal-dialog" role="dialog" aria-modal="true" aria-label="Đánh giá và phản ánh khách sạn" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="login-close" onClick={() => setReviewModalHotel(null)} aria-label="Đóng">
                <X size={18} strokeWidth={1.8} />
              </button>
              <div className="review-modal-hotel-head">
                <h3><Building2 size={20} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> {reviewModalHotel.name}</h3>
                <p className="muted"><MapPin size={15} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> {reviewModalHotel.location} · Điểm {reviewModalHotel.rating}/10</p>
              </div>
              <HotelReviews hotelId={reviewModalHotel.id} session={session} compact />
            </div>
          </div>
        )}

        <Navbar
          page={page}
          setPage={(nextPage) => {
            if (nextPage === 'hotel') setService('hotel')
            setPage(nextPage)
          }}
          session={session}
          theme={theme}
          toggleTheme={toggleTheme}
          scrolled={scrolled}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenRegister={() => setRegisterOpen(true)}
          onLogout={logout}
          onNotify={notify}
        />

        <PwaInstallBanner />

        {catalogStatus === 'error' && (
          <div className="data-error-banner" role="alert">
            <span><AlertTriangle size={16} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Không tải được dữ liệu từ máy chủ. Đang dùng dữ liệu dự phòng.</span>
            <button onClick={catalogValue.retryCatalog}>Thử lại</button>
          </div>
        )}

        <main>
          {page === 'home' && (
            <HomePage
              service={service}
              setService={setService}
              setPage={setPage}
              tripType={tripType}
              setTripType={setTripType}
              keyword={keyword}
              setKeyword={setKeyword}
              passengers={passengers}
              setPassengers={setPassengers}
              dates={dates}
              setDates={setDates}
              onSearch={submitSearch}
              promo={promo}
              setPromo={setPromo}
              onOpenSecurity={() => setTrustModal('security')}
              onOpenSupport={() => setTrustModal('support')}
              onOpenPromos={() => document.querySelector('#promo-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              onChooseRoom={openRoomDetail}
              onQuickBookRoom={openRoomCheckout}
              onChooseItem={chooseItem}
              onQuickBook={quickBookHotel}
              onOpenReviews={setReviewModalHotel}
              isAdmin={isAdmin}
              onAdminAddRoom={openAdminAddRoom}
              onAdminEditRoom={openAdminEditRoom}
              onAdminDeleteRoom={handleAdminDeleteRoom}
            />
          )}

          {page === 'hotel' && (
            <HotelPage
              onChooseRoom={openRoomDetail}
              onQuickBookRoom={openRoomCheckout}
              onOpenReviews={setReviewModalHotel}
              onNavigate={setPage}
              filters={filters}
              setFilters={setFilters}
              search={appliedSearch}
              onClearSearch={() => setAppliedSearch(null)}
              isAdmin={isAdmin}
              onAdminAddRoom={openAdminAddRoom}
              onAdminEditRoom={openAdminEditRoom}
              onAdminDeleteRoom={handleAdminDeleteRoom}
            />
          )}

          {page === 'facilities' && <FacilitiesPage onNavigate={setPage} />}
          {page === 'contact' && <ContactPage onNavigate={setPage} notify={notify} />}
          {page === 'about' && <AboutPage onNavigate={setPage} />}

          {page === 'notfound' && <NotFoundPage onHome={() => setPage('home')} />}

          {page === 'rooms' && (
            <RoomsPage
              hotel={selectedHotel}
              rooms={selectedHotelRooms}
              loading={catalogStatus === 'loading'}
              session={session}
              onBack={() => setPage('hotel')}
              onHome={() => setPage('home')}
              onPick={openRoomCheckout}
              isAdmin={isAdmin}
              onAdminEditRoom={openAdminEditRoom}
              onAdminDeleteRoom={handleAdminDeleteRoom}
            />
          )}

          {page === 'checkout-hotel' && (
            catalogStatus === 'loading' && !roomSelection ? (
              <section className="page container">
                <SkeletonList count={2} label="Đang tải thông tin phòng..." />
              </section>
            ) : roomSelection ? (
              <HotelCheckoutPage
                selection={roomSelection}
                dates={dates}
                session={session}
                traveler={traveler}
                setTraveler={setTraveler}
                onBack={() => setPage(selectedHotelId ? 'rooms' : 'hotel')}
                onHome={() => setPage('home')}
                onInvalid={notify}
                onRequireLogin={requireLogin}
                onPay={(booking) => {
                  setBookings((current) => [booking, ...current.filter((entry) => entry.code !== booking.code)])
                  clearRoomSelection()
                  setPage('bookings')
                  const isSepay = String(booking?.paymentMethod || '').toLowerCase().includes('sepay')
                    || String(booking?.paymentMethod || '').toLowerCase().includes('vietqr')
                    || booking?.status === 'Chờ thanh toán'
                  if (isSepay) {
                    setSepayBooking(booking)
                    notify(`Đơn ${booking.code} đã được tạo! Quét mã VietQR để hoàn tất thanh toán.`)
                  } else {
                    notify(`Đặt chỗ thành công! Mã đơn: ${booking.code}`)
                  }
                }}
              />
            ) : (
              <section className="page container checkout-layout">
                <div className="checkout-main">
                  <button className="back-btn" onClick={() => setPage('hotel')}>
                    <ArrowLeft size={16} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Quay lại trang khách sạn
                  </button>
                  <div className="empty-bookings">
                    <span><BedDouble size={36} strokeWidth={1.8} /></span>
                    <h2>Bạn chưa chọn phòng nào</h2>
                    <p>Hãy chọn khách sạn và loại phòng trước khi tiến hành thanh toán.</p>
                    <div className="empty-actions">
                      <button onClick={() => setPage('hotel')}>Chọn khách sạn</button>
                      <button onClick={() => setPage('home')}>Về trang chủ</button>
                    </div>
                  </div>
                </div>
              </section>
            )
          )}

          {page === 'bookings' && (
            session ? (
              <BookingsPage
                bookings={bookings}
                onCancel={async (code) => {
                  const res = await apiPatch(`/api/bookings/${encodeURIComponent(code)}/cancel`, {})
                  if (!res.ok) {
                    notify(res.networkError ? 'Không kết nối được máy chủ. Thử lại sau.'
                      : (res.data?.error || 'Không thể hủy đơn hàng.'))
                    return
                  }
                  setBookings((current) => current.map((booking) => (
                    booking.code === code ? { ...booking, status: 'Đã hủy' } : booking
                  )))
                  notify(`Đã hủy đặt chỗ ${code}`)
                }}
                onExplore={() => setPage('home')}
                notify={notify}
                onOpenSepay={(b) => setSepayBooking(b)}
              />
            ) : (
              <section className="page container bookings-page">
                <PageHero icon={<ReceiptText size={28} strokeWidth={1.8} />} title="Đặt phòng của tôi" text="Theo dõi các đơn đặt phòng khách sạn & resort trên Mây An Nhiên." />
                <div className="empty-bookings login-required">
                  <span><Lock size={36} strokeWidth={1.8} /></span>
                  <h2>Bạn cần đăng nhập</h2>
                  <p>Vui lòng đăng nhập để xem và quản lý các đặt chỗ của bạn.</p>
                  <div className="empty-actions">
                    <button className="login-required-btn" onClick={requireLoginForBookings}>Đăng nhập ngay</button>
                    <button onClick={() => setPage('home')}>Về trang chủ</button>
                  </div>
                </div>
              </section>
            )
          )}

          {page === 'profile' && (
            <ProfilePage
              session={session}
              onUpdateSession={(updated) => setSession((prev) => ({ ...prev, ...updated }))}
              onRequireLogin={() => setLoginOpen(true)}
              onBack={() => setPage('home')}
              notify={notify}
              onLogout={logout}
            />
          )}

          {page === 'staff/scanner' && (
            <StaffScannerPage
              session={session}
              onNavigate={(p) => setPage(p)}
            />
          )}

          {page === 'ai-chat' && (
            <AiPdfChatPage
              onNavigate={(p) => setPage(p)}
              notify={notify}
            />
          )}

          {page === 'ai-planner' && (
            <AiPlannerPage
              session={session}
              onNavigate={(p) => setPage(p)}
              onBookHotel={(hotel, room, stayDates) => {
                if (stayDates?.depart && stayDates?.ret) {
                  setDates({ depart: stayDates.depart, ret: stayDates.ret })
                }
                if (hotel && room) {
                  openRoomCheckout(hotel, room)
                } else if (hotel) {
                  openRooms(hotel)
                } else {
                  setPage('hotel')
                }
              }}
            />
          )}
        </main>

        <Footer onNavigate={setPage} />

        <FloatingAiWidget
          page={page}
          onOpenFullChat={() => setPage('ai-chat')}
        />

        <MobileBottomNav
          page={page}
          setPage={(nextPage) => {
            if (nextPage === 'hotel') setService('hotel')
            setPage(nextPage)
          }}
          session={session}
          onOpenLogin={() => setLoginOpen(true)}
        />
      </div>
    </CatalogCtx.Provider>
  )
}

