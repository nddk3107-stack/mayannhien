// src/pages/HotelPage.jsx — Trang Danh sách Hạng Phòng của 1 Khách sạn (Mây An Nhiên Hotel)
import { useContext, useMemo, useState } from 'react'
import { BedDouble, Maximize2, Star, MessageSquare, Users, Pencil, Plus, Trash2 } from 'lucide-react'
import { CatalogCtx } from '../data/CatalogContext.js'
import { formatCurrency, localRooms } from '../data/constants.js'
import {
  EmptyResult,
  FilterPanel,
  SearchSummary,
  SkeletonList,
} from '../components/SharedUI.jsx'

const SORT_OPTIONS = [
  { id: 'popular', label: 'Phổ biến nhất' },
  { id: 'price-asc', label: 'Giá thấp nhất' },
  { id: 'price-desc', label: 'Giá cao nhất' },
]

function getRoomBg(room, hotel) {
  if (Array.isArray(room?.images) && room.images[0]) {
    return `url(${room.images[0]})`
  }
  return hotel?.image || 'url(https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=85)'
}

export function HotelPage({
  onChooseRoom,
  onQuickBookRoom,
  onOpenReviews,
  onNavigate,
  filters,
  setFilters,
  search,
  onClearSearch,
  isAdmin,
  onAdminAddRoom,
  onAdminEditRoom,
  onAdminDeleteRoom,
}) {
  const { catalog, catalogStatus } = useContext(CatalogCtx)
  const [sortBy, setSortBy] = useState('popular')
  const keyword = (search?.keyword || '').trim().toLowerCase()

  const roomsSource = useMemo(
    () => (Array.isArray(catalog?.rooms) && catalog.rooms.length > 0 ? catalog.rooms : localRooms),
    [catalog?.rooms],
  )
  const hotelsSource = useMemo(() => catalog?.hotels || [], [catalog?.hotels])

  const filteredRooms = useMemo(() => {
    const base = roomsSource.filter((room) => {
      const parentHotel = hotelsSource.find((h) => h.id === room.hotelId) || hotelsSource[0]
      const totalCapacity = (room.maxAdults || 2) + (room.maxChildren || 0)
      const searchable = `${room.name} ${room.bedType || ''} ${(room.amenities || []).join(' ')}`.toLowerCase()

      return (
        room.price <= filters.maxPrice
        && (!filters.freeCancel || room.freeCancellation)
        && (!filters.central || room.breakfast)
        && (!filters.promoOnly || parentHotel?.hasPromo || room.freeCancellation)
        && (!filters.highRating || totalCapacity >= 3)
        && (!keyword || searchable.includes(keyword))
      )
    })

    const sorted = [...base]
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price)
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price)
    }
    return sorted
  }, [roomsSource, hotelsSource, filters, keyword, sortBy])

  return (
    <section className="vh-container" style={{ paddingTop: 12 }}>
      <div className="vh-page-header centered">
        <h1>Phòng Của Chúng Tôi</h1>
        <div className="vh-hline" />
        <p className="vh-section-sub">
          Khám phá các hạng phòng nghỉ dưỡng tại Mây An Nhiên Hotel — Biển Mỹ Khê, Đà Nẵng.
        </p>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
          <span>&gt;</span>
          <span className="current">{search?.keyword ? `Phòng: ${search.keyword}` : 'Danh Sách Phòng'}</span>
        </nav>
      </div>

      <SearchSummary search={search} onClear={onClearSearch} />

      <div className="vh-listing-layout">
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
        />

        <div className="man-hotel-results-col">
          <div className="man-sort-bar" style={{ marginBottom: 18 }}>
            <div className="man-sort-count">
              <strong>Tìm thấy {filteredRooms.length} hạng phòng phù hợp</strong>
              <div className="man-sort-subrow">
                <small>Giá hiển thị chưa bao gồm mã giảm giá (nếu có) · Mây An Nhiên Hotel</small>
              </div>
            </div>
            <div className="man-sort-controls">
              <span className="man-sort-label">Sắp xếp:</span>
              <div className="man-sort-pills" role="group" aria-label="Sắp xếp hạng phòng">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`man-sort-pill ${sortBy === opt.id ? 'active' : ''}`}
                    onClick={() => setSortBy(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
                {isAdmin && (
                  <button
                    type="button"
                    className="vh-btn-teal"
                    style={{ padding: '6px 14px', fontSize: 13 }}
                    onClick={onAdminAddRoom}
                  >
                    <Plus size={14} /> Thêm Phòng
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {catalogStatus === 'loading' ? (
              <SkeletonList count={3} />
            ) : filteredRooms.length > 0 ? (
              filteredRooms.map((room) => {
                const parentHotel = hotelsSource.find((h) => h.id === room.hotelId) || hotelsSource[0]
                return (
                  <article key={room.id} className="vh-hotel-row-card">
                    <div
                      className="vh-hotel-row-img"
                      style={{
                        backgroundImage: getRoomBg(room, parentHotel),
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      {room.freeCancellation && <span className="vh-room-promo-tag">Miễn Phí Hủy</span>}
                    </div>

                    <div className="vh-hotel-row-info">
                      <h3>{room.name}</h3>
                      <div className="vh-hotel-row-loc" style={{ flexWrap: 'wrap', gap: 12 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <BedDouble size={14} color="#2ec1ac" /> {room.bedType || '1 giường đôi lớn'}
                        </span>
                        {room.sizeSqm ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Maximize2 size={13} color="#2ec1ac" /> {room.sizeSqm} m²
                          </span>
                        ) : null}
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Users size={13} color="#2ec1ac" /> Tối đa {room.maxAdults || 2} người lớn{room.maxChildren > 0 ? `, ${room.maxChildren} trẻ em` : ''}
                        </span>
                      </div>

                      <div className="vh-meta-block">
                        <h4>Tiện Nghi &amp; Chính Sách</h4>
                        <div className="vh-pills">
                          {room.breakfast && <span className="badge ok">Bao gồm bữa sáng</span>}
                          {room.freeCancellation && <span className="badge ok">Hoàn hủy miễn phí</span>}
                          {(room.amenities || []).slice(0, 4).map((perk) => (
                            <span key={perk} className="vh-pill">{perk}</span>
                          ))}
                        </div>
                      </div>

                      <div className="vh-meta-block" style={{ marginBottom: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                          <div className="vh-stars">
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star key={idx} size={14} fill="#f59e0b" color="#f59e0b" />
                            ))}
                            <span className="vh-stars-score">{parentHotel?.rating || 9.2}/10</span>
                          </div>
                          {onOpenReviews && parentHotel && (
                            <button
                              type="button"
                              onClick={() => onOpenReviews(parentHotel)}
                              style={{
                                border: 0,
                                background: 'transparent',
                                color: '#2ec1ac',
                                fontWeight: 600,
                                fontSize: 13,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: 0,
                              }}
                            >
                              <MessageSquare size={14} /> Xem đánh giá
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="vh-hotel-row-cta">
                      <div className="vh-hotel-row-price">
                        {formatCurrency(room.price)}
                        <small>mỗi đêm</small>
                      </div>
                      <button
                        type="button"
                        className="vh-btn-teal"
                        style={{ width: '100%' }}
                        onClick={() => onQuickBookRoom?.(parentHotel, room)}
                      >
                        Đặt Ngay
                      </button>
                      <button
                        type="button"
                        className="vh-btn-outline"
                        style={{ width: '100%' }}
                        onClick={() => onChooseRoom?.(parentHotel, room)}
                      >
                        Xem Chi Tiết
                      </button>
                      {isAdmin && (
                        <div style={{ display: 'flex', gap: 6, width: '100%' }}>
                          <button
                            type="button"
                            onClick={() => onAdminEditRoom?.(room)}
                            style={{
                              flex: 1,
                              border: '1px solid #2ec1ac',
                              background: 'rgba(46, 193, 172, 0.08)',
                              color: '#0f766e',
                              borderRadius: 6,
                              padding: '6px 8px',
                              fontSize: 12.5,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <Pencil size={13} /> Sửa/Ảnh
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdminDeleteRoom?.(room)}
                            style={{
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              borderRadius: 6,
                              padding: '6px 8px',
                              fontSize: 12.5,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                )
              })
            ) : (
              <EmptyResult text="Không có hạng phòng phù hợp. Hãy thử từ khóa khác hoặc đặt lại bộ lọc." />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default HotelPage
