// src/pages/StaffScannerPage.jsx — Giao diện Lễ tân & Check-in (Phong cách eziHotel mộc mạc)
// Giữ nguyên toàn bộ cơ chế Quét QR Camera, Quét ảnh QR, Nhập mã Check-in, Realtime và API /api/staff/*.
import { useState, useEffect, useRef, useMemo } from 'react'
import {
  AlertTriangle,
  BedDouble,
  Bell,
  Calendar,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardList,
  Filter,
  HelpCircle,
  Home,
  ImageUp,
  Lock,
  Menu,
  Phone,
  QrCode,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  User,
  Users,
  XCircle,
} from 'lucide-react'
import { Html5Qrcode } from 'html5-qrcode'
import { apiFetch } from '../services/api.js'
import { useRealtime } from '../realtime/RealtimeContext.jsx'

function getTileColor(booking) {
  const st = String(booking?.status || '').toLowerCase()
  const pay = String(booking?.paymentStatus || '').toLowerCase()
  if (st.includes('hủy') || st.includes('cancel')) return { bg: '#858d99', label: 'Đã hủy' }
  if (st === 'checked_in' || st.includes('check-in') || st.includes('hoàn tất')) return { bg: '#00a859', label: 'Đã Check-in' }
  if (pay === 'pending' || st.includes('chờ')) return { bg: '#ff7828', label: 'Chờ thanh toán' }
  return { bg: '#e52b2b', label: 'Chờ nhận phòng' }
}

export function StaffScannerPage({ session, onNavigate }) {
  const isAuthorized = Boolean(session && (session.role === 'staff' || session.role === 'admin'))

  const [activeTab, setActiveTab] = useState('room-map') // 'room-map' | 'scanner' | 'history'
  const [manualCode, setManualCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [recentCheckins, setRecentCheckins] = useState([])
  const [staffBookings, setStaffBookings] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [colsCount, setColsCount] = useState(5)
  const [cameraError, setCameraError] = useState('')
  const [cameraActive, setCameraActive] = useState(false)
  const [startingCamera, setStartingCamera] = useState(false)
  const [cameras, setCameras] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const html5QrRef = useRef(null)
  const fileInputRef = useRef(null)
  const lastScannedRef = useRef({ text: '', time: 0 })
  const verifyingRef = useRef(false)
  const { status, subscribe } = useRealtime()
  const isConnected = status === 'connected'

  const loadRecentCheckins = async () => {
    if (!isAuthorized) return
    try {
      const res = await apiFetch('/api/staff/checkin/recent')
      if (res.ok && Array.isArray(res.data?.checkins)) {
        setRecentCheckins(res.data.checkins)
      }
    } catch (err) {
      console.error('[scanner] Không thể tải lịch sử check-in:', err)
    }
  }

  const loadStaffBookings = async (q = searchQuery) => {
    if (!isAuthorized) return
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
      const res = await apiFetch(`/api/staff/bookings${qs}`)
      if (res.ok && Array.isArray(res.data?.bookings)) {
        setStaffBookings(res.data.bookings)
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!isAuthorized) return
    loadRecentCheckins()
    loadStaffBookings('')
    if (!subscribe) return
    const u1 = subscribe('booking:checked_in', () => {
      loadRecentCheckins()
      loadStaffBookings()
    })
    const u2 = subscribe('booking:created', () => loadStaffBookings())
    const u3 = subscribe('booking:updated', () => loadStaffBookings())
    return () => { u1?.(); u2?.(); u3?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthorized, subscribe])

  const stopCamera = async () => {
    if (html5QrRef.current) {
      try {
        if (html5QrRef.current.isScanning) {
          await html5QrRef.current.stop()
        }
        await html5QrRef.current.clear()
      } catch {
        // ignore stop errors
      }
    }
    setCameraActive(false)
  }

  const startCamera = async (preferredCameraId = selectedCameraId) => {
    setCameraError('')
    setStartingCamera(true)
    try {
      await stopCamera()
      const elem = document.getElementById('qr-reader')
      if (!elem) return

      const devices = await Html5Qrcode.getCameras()
      if (!devices || devices.length === 0) {
        setCameraError('Không tìm thấy thiết bị Camera / Webcam trên máy. Bạn có thể bấm "Quét từ ảnh QR" hoặc nhập mã đặt phòng bên dưới.')
        setStartingCamera(false)
        return
      }
      setCameras(devices)
      const rearDevice = devices.find((d) => /back|rear|environment|sau/i.test(d.label || ''))
      const camId = preferredCameraId || rearDevice?.id || devices[devices.length - 1].id
      setSelectedCameraId(camId)

      const qr = new Html5Qrcode('qr-reader')
      html5QrRef.current = qr

      const qrConfig = {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        aspectRatio: 1.0,
      }
      const onDecoded = (decodedText) => {
        const now = Date.now()
        if (lastScannedRef.current.text === decodedText && now - lastScannedRef.current.time < 3500) {
          return
        }
        lastScannedRef.current = { text: decodedText, time: now }
        handleVerify({ qrData: decodedText })
      }

      const isMobileDevice = window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
      if (!preferredCameraId && isMobileDevice) {
        try {
          await qr.start({ facingMode: 'environment' }, qrConfig, onDecoded, () => {})
        } catch {
          await qr.start(camId, qrConfig, onDecoded, () => {})
        }
      } else {
        await qr.start(camId, qrConfig, onDecoded, () => {})
      }
      setCameraActive(true)
    } catch (err) {
      const msg = String(err?.message || err || '')
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
        setCameraError('Trình duyệt đã chặn quyền truy cập Camera. Vui lòng cấp quyền Camera hoặc chọn "Quét từ ảnh QR".')
      } else {
        setCameraError('Không thể mở Camera trực tiếp trên thiết bị này. Bạn có thể chọn "Quét từ ảnh QR" hoặc nhập mã đơn bên dưới.')
      }
    } finally {
      setStartingCamera(false)
    }
  }

  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCameraError('')
    try {
      await stopCamera()
      const qr = new Html5Qrcode('qr-reader')
      html5QrRef.current = qr
      const decodedText = await qr.scanFile(file, true)
      handleVerify({ qrData: decodedText })
    } catch {
      setCameraError('Không nhận diện được mã QR trong ảnh đã chọn. Vui lòng chọn ảnh rõ nét hơn hoặc nhập mã đặt chỗ thủ công.')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  useEffect(() => {
    if (!isAuthorized || activeTab !== 'scanner') {
      stopCamera()
      return undefined
    }
    const timer = setTimeout(() => {
      startCamera()
    }, 250)
    return () => {
      clearTimeout(timer)
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthorized, activeTab])

  const handleVerify = async (payload) => {
    if (verifyingRef.current) return
    verifyingRef.current = true
    setLoading(true)
    setResult(null)
    try {
      const res = await apiFetch('/api/staff/checkin/verify', {
        method: 'POST',
        body: payload,
      })

      if (res.ok) {
        setResult({
          success: true,
          message: res.data?.message || 'Check-in thành công!',
          booking: res.data?.booking,
        })
        setManualCode('')
        loadRecentCheckins()
        loadStaffBookings()
      } else {
        setResult({
          success: false,
          error: res.data?.error || 'Xác thực check-in thất bại.',
          alreadyCheckedIn: res.data?.alreadyCheckedIn,
          checkedInAt: res.data?.checkedInAt,
          checkedInBy: res.data?.checkedInBy,
        })
      }
    } catch {
      setResult({
        success: false,
        error: 'Lỗi mạng hoặc máy chủ không phản hồi.',
      })
    } finally {
      verifyingRef.current = false
      setLoading(false)
    }
  }

  const handleTileClick = (booking) => {
    if (!booking?.code) return
    setManualCode(booking.code)
    const st = String(booking.status || '').toLowerCase()
    if (st === 'checked_in' || st.includes('check-in') || st.includes('hủy') || st.includes('hoàn tất')) {
      return
    }
    const guest = booking.travelerName || 'Khách lẻ'
    const roomLabel = booking.roomName || booking.title || 'Phòng'
    if (!window.confirm(`Xác nhận Check-in cho đơn ${booking.code}?\nKhách: ${guest}\nPhòng: ${roomLabel}`)) {
      return
    }
    handleVerify({ bookingCode: booking.code })
  }

  const handleManualSubmit = (e) => {
    e.preventDefault()
    const trimmed = manualCode.trim()
    if (!trimmed) return
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      handleVerify({ qrData: trimmed })
    } else {
      handleVerify({ bookingCode: trimmed })
    }
  }

  const filteredBookings = useMemo(() => {
    return staffBookings.filter((b) => {
      const st = String(b.status || '').toLowerCase()
      const pay = String(b.paymentStatus || '').toLowerCase()
      if (statusFilter === 'checked_in') return st === 'checked_in' || st.includes('check-in')
      if (statusFilter === 'waiting') return st !== 'checked_in' && !st.includes('hủy') && pay !== 'pending'
      if (statusFilter === 'pending') return pay === 'pending' || st.includes('chờ')
      if (statusFilter === 'cancelled') return st.includes('hủy')
      return true
    })
  }, [staffBookings, statusFilter])

  const floor1 = filteredBookings.slice(0, Math.ceil(filteredBookings.length / 2))
  const floor2 = filteredBookings.slice(Math.ceil(filteredBookings.length / 2))

  if (!isAuthorized) {
    return (
      <div style={{ minHeight: '100vh', background: '#f4f6f9', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div style={{ maxWidth: 460, width: '100%', background: '#ffffff', border: '1px solid #dee2e6', borderRadius: 6, padding: 32, textAlign: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ marginBottom: 14, color: '#2196f3' }}>
            <Lock size={42} strokeWidth={1.8} />
          </div>
          <h2 style={{ fontSize: 20, margin: '0 0 10px', color: '#212529' }}>Khu vực dành cho Lễ tân</h2>
          <p style={{ color: '#6c757d', fontSize: 14, marginBottom: 22 }}>
            Trang này chỉ dành cho tài khoản <b>Lễ tân (Staff)</b> hoặc <b>Quản trị viên (Admin)</b> để quản lý nhận phòng và quét mã QR Check-in.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            style={{ width: '100%', padding: '10px 16px', borderRadius: 4, border: 0, background: '#2196f3', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Quay về Trang chủ
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="ezi-shell">
      {/* Deep Navy Left Sidebar (eziHotel style) */}
      <aside className="ezi-sidebar">
        <div className="ezi-logo">
          <BedDouble size={22} color="#38bdf8" />
          <span>Mây An Nhiên</span>
        </div>

        <nav className="ezi-nav">
          <button type="button" className="ezi-nav-item" onClick={() => onNavigate('home')}>
            <Home size={16} /> <span>Trang chủ</span>
          </button>

          <div className="ezi-nav-group-active">
            <div className="ezi-nav-group-head">
              <Bell size={16} /> <span>Lễ tân</span>
            </div>
            <div className="ezi-subnav">
              <button
                type="button"
                className={activeTab === 'room-map' ? 'active' : ''}
                onClick={() => setActiveTab('room-map')}
              >
                Sơ đồ &amp; Danh sách phòng
              </button>
              <button
                type="button"
                className={activeTab === 'scanner' ? 'active' : ''}
                onClick={() => setActiveTab('scanner')}
              >
                Quét mã QR Check-in
              </button>
              <button
                type="button"
                className={activeTab === 'history' ? 'active' : ''}
                onClick={() => setActiveTab('history')}
              >
                Lịch sử Check-in ({recentCheckins.length})
              </button>
            </div>
          </div>

          {session.role === 'admin' && (
            <button type="button" className="ezi-nav-item" onClick={() => onNavigate('admin')}>
              <Settings size={16} /> <span>Quản trị Admin</span>
            </button>
          )}
        </nav>

        <div className="ezi-sidebar-foot">
          <span className={`ezi-live-dot ${isConnected ? 'on' : ''}`} />
          <span>{isConnected ? 'Real-Time đang bật' : 'Đang đồng bộ...'}</span>
        </div>
      </aside>

      {/* Right Workspace */}
      <div className="ezi-main">
        {/* Crisp White Topbar */}
        <header className="ezi-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Menu size={18} color="#495057" />
            <strong style={{ fontSize: 15, color: '#212529' }}>
              {activeTab === 'room-map' ? 'Lễ tân — Quản lý tình trạng phòng & đặt chỗ' : activeTab === 'scanner' ? 'Lễ tân — Quét mã QR Check-in' : 'Lễ tân — Lịch sử Check-in hôm nay'}
            </strong>
          </div>

          <div className="ezi-topbar-right">
            <span className="ezi-hotline"><Phone size={14} /> 1900 1833</span>
            <span className="ezi-help"><HelpCircle size={14} /> Trợ giúp</span>
            <span className="ezi-user-badge">
              <User size={14} /> {(session.name || session.email || 'STAFF').toUpperCase()}
            </span>
          </div>
        </header>

        <main className="ezi-content">
          {/* Quick Check-in Result Banner */}
          {result && (
            <div className={`ezi-result-banner ${result.success ? 'ok' : 'err'}`}>
              {result.success ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
                    <CheckCircle2 size={20} /> {result.message}
                  </div>
                  {result.booking && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px', fontSize: 13.5 }}>
                      <span><b>Mã đơn:</b> {result.booking.code}</span>
                      <span><b>Khách:</b> {result.booking.travelerName}</span>
                      <span><b>Phòng:</b> {result.booking.roomName || result.booking.title}</span>
                      <span><b>Tổng tiền:</b> {new Intl.NumberFormat('vi-VN').format(result.booking.total)} đ</span>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <XCircle size={20} /> {result.error}
                  </div>
                  {result.alreadyCheckedIn && (
                    <small>Đã check-in lúc {result.checkedInAt ? new Date(result.checkedInAt).toLocaleString('vi-VN') : '—'} bởi {result.checkedInBy || 'lễ tân'}.</small>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: SƠ ĐỒ PHÒNG & ĐẶT CHỖ (eziHotel Style) */}
          {activeTab === 'room-map' && (
            <>
              {/* Filter Bar Card */}
              <div className="ezi-filter-card">
                <form
                  className="ezi-filter-row"
                  onSubmit={(e) => { e.preventDefault(); loadStaffBookings(searchQuery) }}
                >
                  <div className="ezi-f-field">
                    <label>Khách hàng / Mã đơn / SĐT</label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Nhập tên khách, mã đơn MAN..."
                    />
                  </div>
                  <div className="ezi-f-field">
                    <label>Check-in nhanh bằng mã đơn</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        placeholder="VD: MAN123456"
                        style={{ textTransform: 'uppercase' }}
                      />
                      <button
                        type="button"
                        className="ezi-btn-green"
                        disabled={loading || !manualCode.trim()}
                        onClick={handleManualSubmit}
                      >
                        Check-in
                      </button>
                    </div>
                  </div>
                  <div className="ezi-filter-actions">
                    <button
                      type="button"
                      className="ezi-btn-outline-blue"
                      onClick={() => { setSearchQuery(''); setStatusFilter('all'); loadStaffBookings('') }}
                    >
                      Nhập lại
                    </button>
                    <button type="submit" className="ezi-btn-blue">
                      <Search size={14} /> Tìm kiếm
                    </button>
                    <button type="button" className="ezi-btn-outline-blue" onClick={() => setActiveTab('scanner')}>
                      <QrCode size={14} /> Quét QR
                    </button>
                  </div>
                </form>
              </div>

              {/* Filter Chips Row + Columns Selector */}
              <div className="ezi-chips-bar">
                <div className="ezi-chips">
                  <button type="button" className={`ezi-chip ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
                    <Filter size={13} /> Tất cả ({staffBookings.length})
                  </button>
                  <button type="button" className={`ezi-chip ${statusFilter === 'checked_in' ? 'active' : ''}`} onClick={() => setStatusFilter('checked_in')}>
                    <span className="ezi-dot" style={{ background: '#00a859' }} /> Đã Check-in
                  </button>
                  <button type="button" className={`ezi-chip ${statusFilter === 'waiting' ? 'active' : ''}`} onClick={() => setStatusFilter('waiting')}>
                    <span className="ezi-dot" style={{ background: '#e52b2b' }} /> Chờ nhận phòng
                  </button>
                  <button type="button" className={`ezi-chip ${statusFilter === 'pending' ? 'active' : ''}`} onClick={() => setStatusFilter('pending')}>
                    <span className="ezi-dot" style={{ background: '#ff7828' }} /> Chờ thanh toán
                  </button>
                  <button type="button" className={`ezi-chip ${statusFilter === 'cancelled' ? 'active' : ''}`} onClick={() => setStatusFilter('cancelled')}>
                    <span className="ezi-dot" style={{ background: '#858d99' }} /> Đã hủy
                  </button>
                </div>

                <div className="ezi-sort-cols">
                  <span>Sắp xếp</span>
                  <select value={colsCount} onChange={(e) => setColsCount(Number(e.target.value))}>
                    <option value={3}>3 cột</option>
                    <option value={4}>4 cột</option>
                    <option value={5}>5 cột</option>
                  </select>
                </div>
              </div>

              {/* Floor Room Tiles */}
              {filteredBookings.length === 0 ? (
                <div className="ezi-white-card" style={{ textAlign: 'center', padding: 40, color: '#6c757d' }}>
                  Chưa có đơn đặt phòng nào khớp bộ lọc.
                </div>
              ) : (
                <>
                  <h3 className="ezi-floor-title">Tầng 1 — Khu vực nhận phòng</h3>
                  <div className="ezi-tile-grid" style={{ gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))` }}>
                    {floor1.map((b, idx) => {
                      const tile = getTileColor(b)
                      return (
                        <div
                          key={b.id}
                          className="ezi-room-tile"
                          style={{ backgroundColor: tile.bg }}
                          onClick={() => handleTileClick(b)}
                          title="Nhấn để xác nhận Check-in mã đơn này"
                        >
                          <div className="ezi-tile-top">
                            <span className="ezi-tile-icons">
                              <BedDouble size={15} />
                              <Calendar size={14} />
                            </span>
                            <strong>{101 + idx} - {b.code.slice(-4)}</strong>
                          </div>
                          <div className="ezi-tile-sub">{b.roomName || b.title}</div>
                          <div className="ezi-tile-foot">
                            <div>{b.departDate ? `${b.departDate.slice(5)} → ${(b.returnDate || '').slice(5)}` : tile.label}</div>
                            <div className="ezi-tile-guest">
                              <Users size={13} /> {(b.travelerName || 'Khách lẻ').toUpperCase()}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {floor2.length > 0 && (
                    <>
                      <h3 className="ezi-floor-title" style={{ marginTop: 22 }}>Tầng 2 — Khu vực lưu trú</h3>
                      <div className="ezi-tile-grid" style={{ gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))` }}>
                        {floor2.map((b, idx) => {
                          const tile = getTileColor(b)
                          return (
                            <div
                              key={b.id}
                              className="ezi-room-tile"
                              style={{ backgroundColor: tile.bg }}
                              onClick={() => handleTileClick(b)}
                              title="Nhấn để xác nhận Check-in mã đơn này"
                            >
                              <div className="ezi-tile-top">
                                <span className="ezi-tile-icons">
                                  <BedDouble size={15} />
                                  <Calendar size={14} />
                                </span>
                                <strong>{201 + idx} - {b.code.slice(-4)}</strong>
                              </div>
                              <div className="ezi-tile-sub">{b.roomName || b.title}</div>
                              <div className="ezi-tile-foot">
                                <div>{b.departDate ? `${b.departDate.slice(5)} → ${(b.returnDate || '').slice(5)}` : tile.label}</div>
                                <div className="ezi-tile-guest">
                                  <Users size={13} /> {(b.travelerName || 'Khách lẻ').toUpperCase()}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB 2: CAMERA QR SCANNER & MANUAL VERIFY */}
          {activeTab === 'scanner' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
              <div className="ezi-white-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Camera size={18} color="#2196f3" /> Camera quét mã QR Check-in
                  </h3>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {cameraActive ? (
                      <button type="button" className="ezi-btn-red" onClick={stopCamera}>
                        <CameraOff size={14} /> Tắt Camera
                      </button>
                    ) : (
                      <button type="button" className="ezi-btn-blue" disabled={startingCamera} onClick={() => startCamera()}>
                        <RefreshCw size={14} /> {startingCamera ? 'Đang mở...' : 'Bật Camera'}
                      </button>
                    )}
                    <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleScanImageFile} />
                    <button type="button" className="ezi-btn-outline-blue" onClick={() => fileInputRef.current?.click()}>
                      <ImageUp size={14} /> Quét từ ảnh
                    </button>
                  </div>
                </div>

                {cameras.length > 1 && (
                  <div style={{ marginBottom: 12 }}>
                    <select
                      value={selectedCameraId}
                      onChange={(e) => { setSelectedCameraId(e.target.value); startCamera(e.target.value) }}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 4, border: '1px solid #ced4da' }}
                    >
                      {cameras.map((cam, idx) => (
                        <option key={cam.id} value={cam.id}>{cam.label || `Camera ${idx + 1}`}</option>
                      ))}
                    </select>
                  </div>
                )}

                {cameraError && (
                  <div style={{ padding: 10, background: '#fff3cd', border: '1px solid #ffeeba', color: '#856404', borderRadius: 4, fontSize: 13.5, marginBottom: 14, display: 'flex', gap: 8 }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0 }} /> <span>{cameraError}</span>
                  </div>
                )}

                <div
                  id="qr-reader"
                  style={{ width: '100%', maxWidth: 400, margin: '0 auto', minHeight: 250, borderRadius: 6, overflow: 'hidden', border: '1px dashed #ced4da', background: '#f8f9fa' }}
                />

                <div style={{ borderTop: '1px solid #e9ecef', marginTop: 18, paddingTop: 16 }}>
                  <label style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>Hoặc nhập mã đặt phòng thủ công:</label>
                  <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="manual-booking-code"
                      type="text"
                      placeholder="Ví dụ: MAN1234567"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      style={{ flex: 1, padding: '9px 12px', borderRadius: 4, border: '1px solid #ced4da', textTransform: 'uppercase' }}
                      disabled={loading}
                    />
                    <button type="submit" disabled={loading || !manualCode.trim()} className="ezi-btn-blue">
                      {loading ? 'Đang duyệt...' : 'Xác nhận Check-in'}
                    </button>
                  </form>
                </div>
              </div>

              <div className="ezi-white-card">
                <h3 style={{ margin: '0 0 14px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ClipboardList size={18} color="#2196f3" /> Check-in gần đây ({recentCheckins.length})
                </h3>
                {recentCheckins.length === 0 ? (
                  <p style={{ color: '#6c757d', textAlign: 'center', padding: 32 }}>Chưa có lượt check-in nào trong hôm nay.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="ezi-table">
                      <thead>
                        <tr>
                          <th>Mã đơn</th>
                          <th>Khách hàng</th>
                          <th>Phòng</th>
                          <th>Giờ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentCheckins.map((item) => (
                          <tr key={item.id}>
                            <td style={{ fontWeight: 700, color: '#2196f3' }}>{item.code}</td>
                            <td>
                              <div>{item.travelerName}</div>
                              {item.travelerPhone && <small style={{ color: '#6c757d' }}>{item.travelerPhone}</small>}
                            </td>
                            <td>{item.roomName || item.title}</td>
                            <td>{item.checkedInAt ? new Date(item.checkedInAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FULL CHECK-IN HISTORY */}
          {activeTab === 'history' && (
            <div className="ezi-white-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ReceiptText size={18} color="#2196f3" /> Lịch sử Check-in hôm nay ({recentCheckins.length} lượt)
                </h3>
                <button type="button" className="ezi-btn-outline-blue" onClick={loadRecentCheckins}>
                  <RefreshCw size={14} /> Làm mới
                </button>
              </div>
              {recentCheckins.length === 0 ? (
                <p style={{ color: '#6c757d', textAlign: 'center', padding: 40 }}>Chưa có lượt check-in nào trong ngày hôm nay.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="ezi-table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Khách hàng</th>
                        <th>Khách sạn / Phòng</th>
                        <th>Giờ Check-in</th>
                        <th>Nhân viên</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentCheckins.map((item) => (
                        <tr key={item.id}>
                          <td style={{ fontWeight: 700, color: '#2196f3' }}>{item.code}</td>
                          <td>
                            <div>{item.travelerName}</div>
                            {item.travelerPhone && <small style={{ color: '#6c757d' }}>{item.travelerPhone}</small>}
                          </td>
                          <td>
                            <div>{item.title}</div>
                            {item.roomName && <small style={{ color: '#00a859' }}>Phòng: {item.roomName}</small>}
                          </td>
                          <td>{item.checkedInAt ? new Date(item.checkedInAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                          <td>{item.checkedInBy ? item.checkedInBy.split('@')[0] : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default StaffScannerPage
