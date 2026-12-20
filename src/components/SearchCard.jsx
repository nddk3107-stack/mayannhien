// src/components/SearchCard.jsx — Khung Kiểm Tra Tình Trạng Phòng (Availability Form) cho 1 khách sạn
import { useState } from 'react'
import { Search, BedDouble } from 'lucide-react'
import { todayISO } from '../data/constants.js'

const QUICK_ROOM_TYPES = ['Deluxe', 'Suite', 'View Biển', 'Twin', 'Family', 'Standard']

export function SearchCard({
  keyword,
  setKeyword,
  setPassengers,
  dates,
  setDates,
  onSubmit,
}) {
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)

  const handleAdultsChange = (val) => {
    const n = Number(val)
    setAdults(n)
    setPassengers?.(n + children)
  }

  const handleChildrenChange = (val) => {
    const n = Number(val)
    setChildren(n)
    setPassengers?.(adults + n)
  }

  return (
    <div className="vh-avail-wrap">
      <div className="vh-avail-card">
        <div className="vh-avail-title">
          <span>Kiểm Tra Tình Trạng Phòng</span>
        </div>

        <form className="vh-avail-form" onSubmit={onSubmit}>
          <div className="vh-field">
            <label htmlFor="vh-search-keyword">Hạng Phòng / Từ Khóa</label>
            <input
              id="vh-search-keyword"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="VD: Deluxe, Suite, View biển..."
              maxLength={80}
            />
          </div>

          <div className="vh-field">
            <label htmlFor="vh-search-checkin">Ngày Nhận Phòng</label>
            <input
              id="vh-search-checkin"
              type="date"
              min={todayISO}
              value={dates.depart}
              onChange={(e) => setDates({ ...dates, depart: e.target.value })}
            />
          </div>

          <div className="vh-field">
            <label htmlFor="vh-search-checkout">Ngày Trả Phòng</label>
            <input
              id="vh-search-checkout"
              type="date"
              min={dates.depart || todayISO}
              value={dates.ret}
              onChange={(e) => setDates({ ...dates, ret: e.target.value })}
            />
          </div>

          <div className="vh-field">
            <label htmlFor="vh-search-adults">Người Lớn</label>
            <select
              id="vh-search-adults"
              value={adults}
              onChange={(e) => handleAdultsChange(e.target.value)}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} người lớn</option>
              ))}
            </select>
          </div>

          <div className="vh-field">
            <label htmlFor="vh-search-children">Trẻ Em</label>
            <select
              id="vh-search-children"
              value={children}
              onChange={(e) => handleChildrenChange(e.target.value)}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n} trẻ em</option>
              ))}
            </select>
          </div>

          <button type="submit" className="vh-btn-teal" style={{ minHeight: '42px', padding: '0 24px' }}>
            <Search size={16} strokeWidth={2.2} />
            <span>Tìm Phòng</span>
          </button>
        </form>

        <div className="vh-quick-cities">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
            <BedDouble size={14} color="#2ec1ac" /> Gợi ý hạng phòng:
          </span>
          <button
            type="button"
            className={`vh-city-chip ${!keyword ? 'active' : ''}`}
            onClick={() => setKeyword('')}
          >
            Tất cả
          </button>
          {QUICK_ROOM_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`vh-city-chip ${keyword === type ? 'active' : ''}`}
              onClick={() => setKeyword(type)}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SearchCard
