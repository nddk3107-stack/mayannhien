// src/pages/HotelPage.jsx — Trang Danh sách Phòng & Khách sạn (Vinh Hotel Style)
import { useContext, useEffect, useMemo, useState } from 'react'
import { MapPin, Navigation, Star, MessageSquare } from 'lucide-react'
import { CatalogCtx } from '../data/CatalogContext.js'
import {
  calculateDistanceKm,
  formatCurrency,
  formatDistance,
  getHotelCoords,
} from '../data/constants.js'
import {
  EmptyResult,
  FilterPanel,
  InteractiveMapModal,
  SearchSummary,
  SkeletonList,
} from '../components/SharedUI.jsx'

const BASE_SORT_OPTIONS = [
  { id: 'popular', label: 'Phổ biến nhất' },
  { id: 'price-asc', label: 'Giá thấp nhất' },
  { id: 'price-desc', label: 'Giá cao nhất' },
  { id: 'rating-desc', label: 'Đánh giá cao nhất' },
]

export function HotelPage({
  onChoose,
  onQuickBook,
  onOpenReviews,
  onNavigate,
  filters,
  setFilters,
  search,
  onClearSearch,
}) {
  const { catalog, catalogStatus } = useContext(CatalogCtx)
  const [sortBy, setSortBy] = useState('popular')
  const [isMapModalOpen, setIsMapModalOpen] = useState(false)
  const keyword = (search?.keyword || '').trim().toLowerCase()

  useEffect(() => {
    if (filters.userLocation && sortBy === 'popular') {
      const timer = setTimeout(() => setSortBy('distance-asc'), 0)
      return () => clearTimeout(timer)
    }
  }, [filters.userLocation, sortBy])

  const hotelsWithDistance = useMemo(() => {
    const loc = filters.userLocation
    return catalog.hotels.map((hotel) => {
      if (!loc) return hotel
      const coords = getHotelCoords(hotel)
      const dist = calculateDistanceKm(loc.lat, loc.lng, coords.lat, coords.lng)
      return { ...hotel, distanceKm: dist }
    })
  }, [catalog.hotels, filters.userLocation])

  const sortOptions = useMemo(() => {
    const list = [...BASE_SORT_OPTIONS]
    if (filters.userLocation) {
      list.unshift({ id: 'distance-asc', label: 'Gần tôi nhất' })
    }
    return list
  }, [filters.userLocation])

  const filteredHotels = useMemo(() => {
    const base = hotelsWithDistance.filter((hotel) => (
      hotel.price <= filters.maxPrice
      && (!filters.promoOnly || hotel.hasPromo || hotel.promo)
      && (!filters.freeCancel || (hotel.perks || []).includes('Miễn phí hủy'))
      && (!filters.highRating || hotel.rating >= 8.5)
      && (!filters.central || (hotel.perks || []).includes('Trung tâm') || hotel.location.includes('Trung tâm'))
      && (!keyword || `${hotel.name} ${hotel.location}`.toLowerCase().includes(keyword))
    ))

    const sorted = [...base]
    if (sortBy === 'distance-asc') {
      sorted.sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999))
    } else if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price)
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price)
    } else if (sortBy === 'rating-desc') {
      sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0))
    }
    return sorted
  }, [hotelsWithDistance, filters, keyword, sortBy])

  return (
    <section className="vh-container" style={{ paddingTop: 12 }}>
      <div className="vh-page-header centered">
        <h1>Phòng Của Chúng Tôi</h1>
        <div className="vh-hline" />
        <nav className="vh-breadcrumb" aria-label="Breadcrumb" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
          <span>&gt;</span>
          <span className="current">{search?.keyword ? `Phòng tại ${search.keyword}` : 'Danh Sách Phòng'}</span>
        </nav>
      </div>

      <SearchSummary search={search} onClear={onClearSearch} />

      <div className="vh-listing-layout">
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
          onOpenMapModal={() => setIsMapModalOpen(true)}
          hotels={hotelsWithDistance}
        />

        <div className="man-hotel-results-col">
          <div className="man-sort-bar" style={{ marginBottom: 18 }}>
            <div className="man-sort-count">
              <strong>Tìm thấy {filteredHotels.length} khách sạn &amp; hạng phòng phù hợp</strong>
              <div className="man-sort-subrow">
                <small>Giá hiển thị đã bao gồm thuế &amp; phí dịch vụ</small>
                {filters.userLocation && (
                  <span className="man-sort-loc-pill">
                    <Navigation size={12} strokeWidth={2} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Vị trí: <b>{filters.userLocation.cityName}</b>
                  </span>
                )}
              </div>
            </div>
            <div className="man-sort-controls">
              <span className="man-sort-label">Sắp xếp:</span>
              <div className="man-sort-pills" role="group" aria-label="Sắp xếp khách sạn">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`man-sort-pill ${sortBy === opt.id ? 'active' : ''}`}
                    onClick={() => setSortBy(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {catalogStatus === 'loading' ? (
              <SkeletonList count={3} />
            ) : filteredHotels.length > 0 ? (
              filteredHotels.map((hotel) => {
                const stars = Math.min(5, Math.max(1, Number(hotel.stars) || 5))
                return (
                  <article key={hotel.id} className="vh-hotel-row-card">
                    <div className="vh-hotel-row-img" style={{ backgroundImage: hotel.image }}>
                      {hotel.hasPromo && <span className="vh-room-promo-tag">Ưu Đãi</span>}
                    </div>

                    <div className="vh-hotel-row-info">
                      <h3>{hotel.name}</h3>
                      <div className="vh-hotel-row-loc">
                        <MapPin size={14} color="#2ec1ac" />
                        <span>{hotel.location}</span>
                        {hotel.distanceKm != null && (
                          <span> · Cách bạn {formatDistance(hotel.distanceKm)}</span>
                        )}
                      </div>

                      <div className="vh-meta-block">
                        <h4>Tiện Nghi Nổi Bật</h4>
                        <div className="vh-pills">
                          {(hotel.perks || []).map((perk) => (
                            <span key={perk} className="vh-pill">{perk}</span>
                          ))}
                        </div>
                      </div>

                      <div className="vh-meta-block" style={{ marginBottom: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                          <div className="vh-stars">
                            {Array.from({ length: stars }).map((_, idx) => (
                              <Star key={idx} size={14} fill="#f59e0b" color="#f59e0b" />
                            ))}
                            <span className="vh-stars-score">{hotel.rating}/10</span>
                          </div>
                          {onOpenReviews && (
                            <button
                              type="button"
                              onClick={() => onOpenReviews(hotel)}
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
                        {formatCurrency(hotel.price)}
                        <small>mỗi đêm</small>
                      </div>
                      <button
                        type="button"
                        className="vh-btn-teal"
                        style={{ width: '100%' }}
                        onClick={() => (onQuickBook ? onQuickBook(hotel) : onChoose(hotel))}
                      >
                        Đặt Ngay
                      </button>
                      <button
                        type="button"
                        className="vh-btn-outline"
                        style={{ width: '100%' }}
                        onClick={() => onChoose(hotel)}
                      >
                        Xem Chi Tiết
                      </button>
                    </div>
                  </article>
                )
              })
            ) : (
              <EmptyResult text="Không có phòng hoặc khách sạn phù hợp. Hãy thử từ khóa khác hoặc đặt lại bộ lọc." />
            )}
          </div>
        </div>
      </div>

      <InteractiveMapModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        hotels={hotelsWithDistance}
        userLocation={filters.userLocation}
        onChooseHotel={onChoose}
      />
    </section>
  )
}

export default HotelPage
