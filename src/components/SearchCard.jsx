// src/components/SearchCard.jsx — Hộp tìm kiếm Khách sạn Mây An Nhiên
import { useEffect, useRef, useState } from 'react'
import {
  Building2,
  Home,
  Building,
  MapPin,
  Calendar,
  Users,
  Search,
} from 'lucide-react'

const SERVICE_TABS = [
  { id: 'hotel', Icon: Building2, label: 'Khách sạn' },
]

const QUICK_DESTINATIONS = ['Đà Nẵng', 'Phú Quốc', 'Đà Lạt', 'Nha Trang', 'Hà Nội', 'Sa Pa', 'Hạ Long', 'TP.HCM']

const HOTEL_SUB_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'hotel', Icon: Building2, label: 'Khách sạn' },
  { id: 'villa', Icon: Home, label: 'Biệt thự' },
  { id: 'apartment', Icon: Building, label: 'Căn hộ' },
]

export function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="visual-card visual-main">
        <img src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=90" alt="" />
        <div className="visual-caption">
          <span>Signature stay</span>
          <b>Đà Nẵng · Nghỉ dưỡng 5 sao</b>
        </div>
      </div>
    </div>
  )
}

export function SearchCard({
  setService,
  keyword,
  setKeyword,
  setPassengers,
  dates,
  setDates,
  onSubmit,
}) {
  const [popoverOpen, setPopoverOpen] = useState(false)
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)
  const [rooms, setRooms] = useState(1)
  const [hotelSubTab, setHotelSubTab] = useState('all')
  const popoverRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) setPopoverOpen(false)
    }
    if (popoverOpen) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [popoverOpen])

  const updateCounts = (nextAdults, nextChildren) => {
    const safeAdults = Math.max(1, nextAdults)
    const safeChildren = Math.max(0, nextChildren)
    setAdults(safeAdults)
    setChildren(safeChildren)
    setPassengers?.(safeAdults + safeChildren)
  }

  return (
    <form className="search-card mayan-search-card tvl-white-card" onSubmit={onSubmit}>
      {/* 1. Tab Khách sạn */}
      <div className="tvl-service-pills" role="tablist" aria-label="Tìm kiếm khách sạn">
        {SERVICE_TABS.map((item) => {
          const TabIcon = item.Icon
          return (
            <button
              type="button"
              key={item.id}
              role="tab"
              aria-selected="true"
              className="tvl-service-pill active"
              onClick={() => setService?.('hotel')}
            >
              <span className="tvl-pill-icon" aria-hidden="true">
                <TabIcon size={18} strokeWidth={1.8} />
              </span>
              <span className="tvl-pill-label">{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* 2. Phân loại nơi lưu trú */}
      <div className="tvl-subcat-row">
        <div className="tvl-subcat-chips">
          {HOTEL_SUB_TABS.map((sub) => {
            const SubIcon = sub.Icon
            return (
              <button
                type="button"
                key={sub.id}
                className={`tvl-subcat-chip ${hotelSubTab === sub.id ? 'active' : ''}`}
                onClick={() => setHotelSubTab(sub.id)}
              >
                {SubIcon && <SubIcon size={15} strokeWidth={1.8} aria-hidden="true" />}
                <span>{sub.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 3. Thanh Tìm Kiếm 3 Cột Liền Khối */}
      <div className="tvl-search-bar-wrap">
        <div className="tvl-labels-row">
          <span className="tvl-col-label">Thành phố, địa điểm hoặc tên khách sạn:</span>
          <span className="tvl-col-label">Ngày nhận phòng và trả phòng</span>
          <span className="tvl-col-label">Khách và Phòng</span>
          <span className="tvl-col-label-spacer" aria-hidden="true" />
        </div>

        <div className="tvl-joined-bar">
          {/* Cột 1: Địa điểm / Khách sạn */}
          <div className="tvl-bar-cell tvl-cell-location">
            <span className="tvl-cell-icon" aria-hidden="true">
              <MapPin size={18} strokeWidth={1.8} />
            </span>
            <input
              type="text"
              className="tvl-single-input"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Thành phố, khách sạn, điểm đến"
              aria-label="Thành phố, địa điểm hoặc tên khách sạn"
              maxLength={80}
            />
          </div>

          {/* Cột 2: Ngày nhận phòng & trả phòng */}
          <div className="tvl-bar-cell tvl-cell-dates">
            <span className="tvl-cell-icon" aria-hidden="true">
              <Calendar size={18} strokeWidth={1.8} />
            </span>
            <div className="tvl-dates-inline">
              <input
                type="date"
                value={dates.depart}
                onChange={(e) => setDates({ ...dates, depart: e.target.value })}
                aria-label="Ngày nhận phòng"
              />
              <span className="tvl-date-sep">—</span>
              <input
                type="date"
                value={dates.ret}
                onChange={(e) => setDates({ ...dates, ret: e.target.value })}
                aria-label="Ngày trả phòng"
              />
            </div>
          </div>

          {/* Cột 3: Khách và Phòng */}
          <div className="tvl-bar-cell tvl-cell-guests" ref={popoverRef}>
            <span className="tvl-cell-icon" aria-hidden="true">
              <Users size={18} strokeWidth={1.8} />
            </span>
            <button
              type="button"
              className="tvl-guests-trigger"
              onClick={() => setPopoverOpen(!popoverOpen)}
              aria-expanded={popoverOpen}
            >
              <span>{adults} người lớn, {children} Trẻ em, {rooms} phòng</span>
            </button>

            {popoverOpen && (
              <div className="passenger-popover-dropdown tvl-popover">
                <div className="popover-row">
                  <div>
                    <b>Người lớn</b>
                    <small>Từ 12 tuổi trở lên</small>
                  </div>
                  <div className="counter-btns">
                    <button type="button" onClick={() => updateCounts(adults - 1, children)} disabled={adults <= 1}>-</button>
                    <span>{adults}</span>
                    <button type="button" onClick={() => updateCounts(adults + 1, children)} disabled={adults >= 8}>+</button>
                  </div>
                </div>

                <div className="popover-row">
                  <div>
                    <b>Trẻ em</b>
                    <small>Từ 2 - 11 tuổi</small>
                  </div>
                  <div className="counter-btns">
                    <button type="button" onClick={() => updateCounts(adults, children - 1)} disabled={children <= 0}>-</button>
                    <span>{children}</span>
                    <button type="button" onClick={() => updateCounts(adults, children + 1)} disabled={children >= 4}>+</button>
                  </div>
                </div>

                <div className="popover-row">
                  <div>
                    <b>Phòng</b>
                    <small>Số lượng phòng nghỉ</small>
                  </div>
                  <div className="counter-btns">
                    <button type="button" onClick={() => setRooms(Math.max(1, rooms - 1))} disabled={rooms <= 1}>-</button>
                    <span>{rooms}</span>
                    <button type="button" onClick={() => setRooms(Math.min(5, rooms + 1))} disabled={rooms >= 5}>+</button>
                  </div>
                </div>

                <div className="popover-foot">
                  <button type="button" className="popover-done-btn" onClick={() => setPopoverOpen(false)}>
                    Xong
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Nút Tìm Kiếm */}
          <button
            type="submit"
            className="tvl-joined-search-btn"
            title="Tìm khách sạn ngay"
            aria-label="Tìm khách sạn"
          >
            <Search size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        {/* Gợi ý điểm đến nhanh */}
        <div className="tvl-quick-routes-bar" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '10px', fontSize: '0.82rem' }}>
          <span style={{ opacity: 0.75, fontWeight: 600 }}>Điểm đến nổi bật:</span>
          {QUICK_DESTINATIONS.map((dest) => (
            <button
              type="button"
              key={dest}
              className={`tvl-subcat-chip ${keyword === dest ? 'active' : ''}`}
              style={{ padding: '4px 10px', fontSize: '0.78rem' }}
              onClick={() => setKeyword(dest)}
            >
              <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>{dest}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Dải đối tác khách sạn */}
      <div className="tvl-trusted-strip">
        <span className="tvl-trusted-label">Đối tác khách sạn chính thức</span>
        <div className="tvl-trusted-logos">
          <span className="tvl-partner-logo marriott">MARRIOTT</span>
          <span className="tvl-partner-logo vinpearl">VINPEARL</span>
          <span className="tvl-partner-logo accor">ACCOR</span>
          <span className="tvl-partner-logo">INTERCONTINENTAL</span>
        </div>
      </div>
    </form>
  )
}
