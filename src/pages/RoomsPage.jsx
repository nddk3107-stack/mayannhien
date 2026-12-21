// src/pages/RoomsPage.jsx — Trang Chi Tiết Khách Sạn & Chọn Hạng Phòng
import React, { useState } from 'react'
import {
  Armchair,
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Check,
  Coffee,
  KeyRound,
  Lock,
  MapPin,
  Pencil,
  Refrigerator,
  ShowerHead,
  Snowflake,
  Sofa,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Wifi,
  Wind,
} from 'lucide-react'
import { formatCurrency, groupAmenities } from '../data/constants.js'
import { SkeletonList } from '../components/SharedUI.jsx'
import HotelReviews from '../components/HotelReviews.jsx'

function renderGroupIcon(groupName) {
  if (/giường|nội thất/i.test(groupName)) return <BedDouble size={16} strokeWidth={1.8} />
  if (/thiết bị/i.test(groupName)) return <Snowflake size={16} strokeWidth={1.8} />
  if (/phòng tắm/i.test(groupName)) return <ShowerHead size={16} strokeWidth={1.8} />
  if (/kết nối/i.test(groupName)) return <Wifi size={16} strokeWidth={1.8} />
  return <KeyRound size={16} strokeWidth={1.8} />
}

function renderAmenityIcon(name) {
  if (/wi-?fi/i.test(name)) return <Wifi size={14} strokeWidth={1.8} />
  if (/điều hòa/i.test(name)) return <Snowflake size={14} strokeWidth={1.8} />
  if (/^tv|tv /i.test(name)) return <Tv size={14} strokeWidth={1.8} />
  if (/giường/i.test(name)) return <BedDouble size={14} strokeWidth={1.8} />
  if (/vòi hoa sen/i.test(name)) return <ShowerHead size={14} strokeWidth={1.8} />
  if (/bồn tắm/i.test(name)) return <Bath size={14} strokeWidth={1.8} />
  if (/khăn|áo choàng/i.test(name)) return <Sparkles size={14} strokeWidth={1.8} />
  if (/két/i.test(name)) return <Lock size={14} strokeWidth={1.8} />
  if (/ấm đun/i.test(name)) return <Coffee size={14} strokeWidth={1.8} />
  if (/tủ lạnh|minibar/i.test(name)) return <Refrigerator size={14} strokeWidth={1.8} />
  if (/máy sấy/i.test(name)) return <Wind size={14} strokeWidth={1.8} />
  if (/bàn làm việc/i.test(name)) return <Armchair size={14} strokeWidth={1.8} />
  if (/phòng khách/i.test(name)) return <Sofa size={14} strokeWidth={1.8} />
  return <Check size={14} strokeWidth={1.8} />
}

export function RoomImage({ src, fallback, alt, className = '' }) {
  const [failed, setFailed] = useState(!src)
  if (failed || !src) {
    return (
      <div className={`room-img-fallback ${className}`} style={{ backgroundImage: fallback, backgroundSize: 'cover', backgroundPosition: 'center' }} role="img" aria-label={alt || 'ảnh phòng'}>
        <span><Building2 size={28} strokeWidth={1.8} /></span>
      </div>
    )
  }
  return <img className={className} src={src} alt={alt || ''} loading="lazy" onError={() => setFailed(true)} />
}

export function RoomGallery({ hotel, room }) {
  const images = Array.isArray(room?.images) ? room.images.filter(Boolean) : []
  const [active, setActive] = useState(0)
  if (images.length === 0) {
    return <RoomImage fallback={hotel?.image} alt={room?.name} className="room-gallery-main" />
  }
  const activeSrc = images[Math.min(active, images.length - 1)]
  return (
    <div className="room-gallery">
      <RoomImage key={activeSrc} src={activeSrc} fallback={hotel?.image} alt={room?.name} className="room-gallery-main" />
      {images.length > 1 && (
        <div className="room-gallery-thumbs">
          {images.map((img, index) => (
            <button key={img} type="button" className={index === active ? 'active' : ''} onClick={() => setActive(index)} aria-label={`Ảnh ${index + 1}`}>
              <RoomImage key={img} src={img} alt={`${room.name} ${index + 1}`} className="room-thumb-img" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function AmenityGroups({ amenities }) {
  const groups = groupAmenities(amenities)
  if (groups.length === 0) {
    return <p className="muted">Loại phòng này chưa có thông tin tiện nghi chi tiết.</p>
  }
  return (
    <div className="amenity-groups">
      {groups.map((group) => (
        <div key={group.name} className="amenity-group">
          <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {renderGroupIcon(group.name)} {group.name}
          </h4>
          <ul>
            {group.items.map((item) => (
              <li key={item}>
                <span className="amenity-ic">{renderAmenityIcon(item)}</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default function RoomsPage({ hotel, rooms, loading, session, onBack, onPick, onHome, isAdmin, onAdminEditRoom, onAdminDeleteRoom }) {
  if (!hotel && (!rooms || rooms.length === 0)) {
    return (
      <section className="vh-container" style={{ paddingTop: 32 }}>
        <div className="empty-bookings">
          <span><BedDouble size={36} strokeWidth={1.8} /></span>
          <h2>Bạn chưa chọn hạng phòng</h2>
          <p>Hãy chọn một hạng phòng để xem thông tin chi tiết và tiện nghi.</p>
          <div className="empty-actions">
            <button type="button" className="vh-btn-teal" onClick={onBack}>Xem Danh Sách Phòng</button>
          </div>
        </div>
      </section>
    )
  }

  const featuredRoom = rooms?.[0] || null
  const displayTitle = featuredRoom?.name || hotel?.name || 'Chi Tiết Phòng'
  const otherRooms = (rooms || []).slice(1)

  return (
    <section className="vh-container" style={{ paddingTop: 8 }}>
      <div className="vh-page-header">
        <button type="button" className="back-btn" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={1.8} /> Quay Lại Danh Sách Phòng
        </button>
        <h1>{displayTitle}</h1>
        <nav className="vh-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => (onHome ? onHome() : onBack())}>Trang Chủ</button>
          <span>&gt;</span>
          <button type="button" onClick={onBack}>Phòng</button>
          <span>&gt;</span>
          <span className="current">{displayTitle}</span>
        </nav>
      </div>

      {/* Hotel Overview Strip */}
      <div className="vh-info-card" style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="vh-stars">
              {Array.from({ length: Number(hotel?.stars) || 5 }).map((_, idx) => (
                <Star key={idx} size={15} fill="#f59e0b" color="#f59e0b" />
              ))}
            </span>
            <strong style={{ fontSize: 14 }}>{hotel?.rating || 9.2}/10 · Mây An Nhiên Hotel</strong>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
            <MapPin size={15} color="#2ec1ac" /> Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng
          </p>
        </div>
        <div className="vh-pills">
          <span className="vh-pill"><Check size={13} color="#2ec1ac" /> Xác nhận tức thì</span>
          <span className="vh-pill"><Check size={13} color="#2ec1ac" /> Giá niêm yết minh bạch</span>
          <span className="vh-pill"><Check size={13} color="#2ec1ac" /> Lễ tân hỗ trợ 24/7</span>
        </div>
      </div>

      {loading ? (
        <SkeletonList count={2} label="Đang tải thông tin phòng..." />
      ) : featuredRoom ? (
        <div className="vh-info-card" style={{ marginBottom: 32, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 24, alignItems: 'start' }}>
          <RoomGallery hotel={hotel} room={featuredRoom} />

          <div>
            <h2 style={{ margin: '0 0 8px', fontSize: 24 }}>{featuredRoom.name}</h2>
            <p className="vh-room-price" style={{ fontSize: 22, marginBottom: 14 }}>
              {formatCurrency(featuredRoom.price)} <span>/ đêm</span>
            </p>
            <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: 14.5 }}>
              <BedDouble size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              {featuredRoom.bedType}{featuredRoom.sizeSqm ? ` · ${featuredRoom.sizeSqm} m²` : ''} · Tối đa {featuredRoom.maxAdults} người lớn{featuredRoom.maxChildren > 0 ? `, ${featuredRoom.maxChildren} trẻ em` : ''}
            </p>
            <div className="vh-pills" style={{ marginBottom: 16 }}>
              {featuredRoom.breakfast && <span className="badge ok">Bao gồm bữa sáng</span>}
              {featuredRoom.freeCancellation && <span className="badge ok">Hoàn hủy miễn phí</span>}
              <span className="vh-pill">Nhận phòng {featuredRoom.checkinTime || '14:00'} · Trả phòng {featuredRoom.checkoutTime || '12:00'}</span>
            </div>

            <AmenityGroups amenities={featuredRoom.amenities} />

            <div style={{ marginTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="vh-btn-teal"
                style={{ minHeight: 44, padding: '0 28px' }}
                onClick={() => onPick(hotel, featuredRoom)}
              >
                Đặt Phòng Này
              </button>
              <button type="button" className="vh-btn-outline" onClick={onBack}>
                Xem Hạng Phòng Khác
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => onAdminEditRoom?.(featuredRoom)}
                    style={{
                      minHeight: 44,
                      padding: '0 18px',
                      border: '1px solid #2ec1ac',
                      background: 'rgba(46, 193, 172, 0.1)',
                      color: '#0f766e',
                      borderRadius: 6,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Pencil size={15} /> Sửa thông tin &amp; Thêm ảnh phòng
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdminDeleteRoom?.(featuredRoom)}
                    style={{
                      minHeight: 44,
                      padding: '0 16px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      borderRadius: 6,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Trash2 size={15} /> Xóa phòng
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="vh-info-card" style={{ textAlign: 'center', padding: 36, marginBottom: 32 }}>
          <strong>Chưa có phòng nào</strong>
          <p style={{ color: 'var(--text-muted)' }}>Khách sạn hiện đang cập nhật hạng phòng. Vui lòng quay lại sau.</p>
        </div>
      )}

      {otherRooms.length > 0 && (
        <>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 18px', textTransform: 'uppercase' }}>
            Các Hạng Phòng Khác Tại Khách Sạn
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 36 }}>
            {otherRooms.map((room) => (
              <article key={room.id} className="vh-hotel-row-card">
                <div className="vh-hotel-row-img">
                  <RoomImage
                    src={room.images?.[0]}
                    fallback={hotel?.image}
                    alt={room.name}
                    className="room-gallery-main"
                  />
                </div>

                <div className="vh-hotel-row-info">
                  <h3>{room.name}</h3>
                  <p style={{ margin: '0 0 10px', color: 'var(--text-muted)', fontSize: 14 }}>
                    <BedDouble size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    {room.bedType}{room.sizeSqm ? ` · ${room.sizeSqm} m²` : ''} · Tối đa {room.maxAdults} người lớn{room.maxChildren > 0 ? `, ${room.maxChildren} trẻ em` : ''}
                  </p>

                  <div className="vh-pills" style={{ marginBottom: 10 }}>
                    {room.breakfast && <span className="badge ok">Bao gồm bữa sáng</span>}
                    {room.freeCancellation && <span className="badge ok">Hoàn hủy miễn phí</span>}
                  </div>

                  <div className="vh-pills">
                    {(room.amenities || []).slice(0, 6).map((item) => (
                      <span key={item} className="vh-pill">
                        {renderAmenityIcon(item)} {item}
                      </span>
                    ))}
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
                    onClick={() => onPick(hotel, room)}
                  >
                    Đặt Ngay
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {hotel && <HotelReviews hotelId={hotel.id} session={session} />}
    </section>
  )
}
