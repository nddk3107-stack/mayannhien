// src/components/HotelReviews.jsx — Đánh giá & phản ánh khách sạn từ khách hàng
import { useEffect, useState } from 'react'
import {
  BellRing,
  Check,
  CheckCircle2,
  Lock,
  Megaphone,
  MessageSquare,
  Reply,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react'
import { apiFetch } from '../services/api.js'
import { formatDateVN, todayISO } from '../data/constants.js'
import { useRealtime } from '../realtime/RealtimeContext.jsx'

export const FEEDBACK_CATEGORIES = ['Phòng ốc', 'Vệ sinh', 'Dịch vụ / Nhân viên', 'Tiện nghi / Wi-Fi', 'Khác']

export function HotelReviews({ hotelId, session, compact = false }) {
  const isAdmin = session?.role === 'admin'
  const [reviews, setReviews] = useState([])
  const [filterTab, setFilterTab] = useState('all') // all | review | feedback | 5star
  const [mode, setMode] = useState('review') // review | feedback
  const [category, setCategory] = useState(FEEDBACK_CATEGORIES[0])
  const [name, setName] = useState(session?.name || '')
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [hoverRating, setHoverRating] = useState(0)
  const [submittedMsg, setSubmittedMsg] = useState('')
  const [submitErr, setSubmitErr] = useState('')
  const [replyingId, setReplyingId] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [savingReply, setSavingReply] = useState(false)
  const { subscribe } = useRealtime()

  useEffect(() => {
    let active = true
    apiFetch(`/api/hotels/${hotelId}/reviews`).then((res) => {
      const items = res.data?.reviews || res.data?.items || []
      if (active && res.ok && Array.isArray(items)) {
        setReviews(items.map((r) => ({
          id: r.id,
          userId: r.user_id || r.userId,
          avatar_url: r.avatar_url || r.avatarUrl || '',
          type: r.type === 'feedback' || r.category ? 'feedback' : 'review',
          category: r.category,
          name: r.user_name || r.userName || r.name || 'Khách hàng',
          rating: r.rating,
          text: r.comment || r.text || '',
          verifiedStay: Boolean(r.verified_stay),
          adminReply: r.admin_reply || '',
          adminReplyAt: r.admin_reply_at || '',
          date: (r.created_at || r.createdAt || todayISO).slice(0, 10),
        })))
      }
    }).catch(() => { })
    return () => { active = false }
  }, [hotelId])

  useEffect(() => {
    if (session?.name && !name) setName(session.name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.name])

  useEffect(() => {
    if (!subscribe) return
    const unsub = subscribe('user:avatar:updated', (payload) => {
      const data = payload?.data || payload
      if (!data?.userId) return
      setReviews((prev) =>
        prev.map((rev) =>
          Number(rev.userId) === Number(data.userId)
            ? { ...rev, avatar_url: data.avatarUrl || '' }
            : rev,
        ),
      )
    })
    return () => unsub?.()
  }, [subscribe])

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '—'

  const filteredReviews = reviews.filter((r) => {
    if (filterTab === 'review') return r.type !== 'feedback'
    if (filterTab === 'feedback') return r.type === 'feedback'
    if (filterTab === '5star') return r.rating === 5
    return true
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!session) {
      setSubmitErr('Vui lòng đăng nhập để gửi bình luận và đánh giá.')
      return
    }
    if (!name.trim() || text.trim().length < 3) {
      setSubmitErr('Vui lòng nhập tên và nội dung bình luận tối thiểu 3 ký tự.')
      return
    }
    setSubmitErr('')
    const reviewData = {
      type: mode,
      rating,
      comment: text.trim(),
      category: mode === 'feedback' ? category : '',
      userName: name.trim(),
    }

    const res = await apiFetch(`/api/hotels/${hotelId}/reviews`, {
      method: 'POST',
      body: reviewData,
    })
    if (!res.ok) {
      setSubmitErr(res.data?.error || 'Không thể gửi bình luận. Vui lòng thử lại.')
      return
    }
    const created = res.data?.review
    const newReview = {
      id: created?.id || `rev-${Date.now()}`,
      userId: session.id,
      avatar_url: session.avatarUrl || '',
      type: mode,
      category: mode === 'feedback' ? category : undefined,
      name: name.trim(),
      rating,
      text: text.trim(),
      verifiedStay: Boolean(created?.verified_stay),
      adminReply: '',
      adminReplyAt: '',
      date: todayISO,
    }

    setReviews((prev) => [newReview, ...prev])
    setText('')
    setRating(5)
    setSubmittedMsg(mode === 'feedback'
      ? 'Phản ánh của bạn đã được ghi nhận trực tiếp vào hệ thống!'
      : 'Cảm ơn bạn đã gửi bình luận & đánh giá!')
    window.setTimeout(() => setSubmittedMsg(''), 3500)
  }

  const handleAdminSaveReply = async (reviewId) => {
    if (!isAdmin || savingReply) return
    setSavingReply(true)
    try {
      const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: 'PATCH',
        body: { reply: replyText.trim() },
      })
      if (res.ok) {
        const updated = res.data?.data
        setReviews((prev) => prev.map((r) => (
          r.id === reviewId
            ? { ...r, adminReply: updated?.admin_reply ?? replyText.trim(), adminReplyAt: updated?.admin_reply_at || todayISO }
            : r
        )))
        setReplyingId(null)
        setReplyText('')
      }
    } finally {
      setSavingReply(false)
    }
  }

  const handleAdminDeleteReview = async (reviewId) => {
    if (!isAdmin) return
    if (!window.confirm('Bạn có chắc muốn xóa bình luận này?')) return
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' })
    if (res.ok) {
      setReviews((prev) => prev.filter((r) => r.id !== reviewId))
    }
  }

  const avgStarCount = Math.round(Number(avgRating) || 0)

  return (
    <div className={`hotel-reviews ${compact ? 'compact' : ''}`}>
      <div className="reviews-header">
        <div>
          <h2>
            <MessageSquare size={20} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Đánh giá & Phản ánh từ khách hàng
          </h2>
          <p className="muted">Chia sẻ trải nghiệm lưu trú hoặc gửi phản ánh để khách sạn nâng cao chất lượng.</p>
        </div>
        <div className="reviews-summary">
          <span className="reviews-avg">{avgRating}</span>
          <div>
            <span className="reviews-stars" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {Array.from({ length: avgStarCount }).map((_, idx) => (
                <Star key={idx} size={14} strokeWidth={1.8} fill="currentColor" />
              ))}
            </span>
            <small>{reviews.length} lượt đánh giá & phản ánh</small>
          </div>
        </div>
      </div>

      <div className="reviews-filter-bar">
        <button
          type="button"
          className={`momo-filter-chip ${filterTab === 'all' ? 'active' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          Tất cả ({reviews.length})
        </button>
        <button
          type="button"
          className={`momo-filter-chip ${filterTab === 'review' ? 'active' : ''}`}
          onClick={() => setFilterTab('review')}
        >
          <Star size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Bình luận ({reviews.filter((r) => r.type !== 'feedback').length})
        </button>
        <button
          type="button"
          className={`momo-filter-chip ${filterTab === 'feedback' ? 'active' : ''}`}
          onClick={() => setFilterTab('feedback')}
        >
          <Megaphone size={13} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Phản ánh ({reviews.filter((r) => r.type === 'feedback').length})
        </button>
        <button
          type="button"
          className={`momo-filter-chip ${filterTab === '5star' ? 'active' : ''}`}
          onClick={() => setFilterTab('5star')}
        >
          5 sao
        </button>
      </div>

      <div className="reviews-list">
        {filteredReviews.map((review) => (
          <article key={review.id} className={`review-card ${review.type === 'feedback' ? 'is-feedback' : ''}`}>
            <div className="review-top">
              <div className="review-avatar">
                {review.avatar_url ? (
                  <img
                    src={review.avatar_url}
                    alt={review.name || review.user_name}
                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  (review.name || review.user_name || 'K').charAt(0).toUpperCase()
                )}
              </div>
              <div className="review-top-info">
                <div className="review-name-row">
                  <b>{review.name}</b>
                  {review.type === 'feedback' ? (
                    <span className="review-type-badge feedback">
                      <Megaphone size={12} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Phản ánh · {review.category || 'Dịch vụ'}
                    </span>
                  ) : (
                    <span className="review-type-badge verified">
                      <Check size={12} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {review.verifiedStay ? 'Đã xác thực đặt phòng' : 'Đánh giá lưu trú'}
                    </span>
                  )}
                  {isAdmin && (
                    <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(replyingId === review.id ? null : review.id)
                          setReplyText(review.adminReply || '')
                        }}
                        style={{
                          border: '1px solid #2ec1ac',
                          background: 'rgba(46, 193, 172, 0.08)',
                          color: '#0f766e',
                          borderRadius: 6,
                          padding: '3px 8px',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Reply size={12} /> {review.adminReply ? 'Sửa phản hồi' : 'Phản hồi'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminDeleteReview(review.id)}
                        style={{
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          borderRadius: 6,
                          padding: '3px 8px',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Trash2 size={12} /> Xóa
                      </button>
                    </span>
                  )}
                </div>
                <div className="review-meta">
                  <span className="review-stars" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        strokeWidth={1.8}
                        fill={s <= review.rating ? 'currentColor' : 'none'}
                      />
                    ))}
                  </span>
                  <small>{formatDateVN(review.date)}</small>
                </div>
              </div>
            </div>
            <p>{review.text}</p>
            {review.adminReply && (
              <div style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 8,
                background: 'rgba(46, 193, 172, 0.08)',
                borderLeft: '3px solid #2ec1ac',
                fontSize: 13.5,
              }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0f766e', fontSize: 13 }}>
                  <ShieldCheck size={14} /> Phản hồi chính thức từ Mây An Nhiên Hotel
                </strong>
                <p style={{ margin: '4px 0 0' }}>{review.adminReply}</p>
              </div>
            )}
            {isAdmin && replyingId === review.id && (
              <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Nhập phản hồi chính thức của khách sạn..."
                  style={{
                    flex: 1,
                    minWidth: 220,
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    padding: '8px 10px',
                    fontSize: 13.5,
                  }}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="vh-btn-teal"
                    style={{ padding: '7px 14px', fontSize: 13 }}
                    disabled={savingReply}
                    onClick={() => handleAdminSaveReply(review.id)}
                  >
                    {savingReply ? 'Đang lưu...' : 'Lưu phản hồi'}
                  </button>
                  <button
                    type="button"
                    className="vh-btn-outline"
                    style={{ padding: '7px 12px', fontSize: 13 }}
                    onClick={() => setReplyingId(null)}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}
            {review.type === 'feedback' && !review.adminReply && (
              <div className="feedback-reply-note">
                <BellRing size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Bộ phận CSKH Mây An Nhiên đã tiếp nhận phản ánh này.
              </div>
            )}
          </article>
        ))}

        {filteredReviews.length === 0 && <p className="muted">Chưa có mục nào trong bộ lọc này. Hãy chia sẻ ý kiến của bạn bên dưới!</p>}
      </div>

      {!session ? (
        <div className="review-form" style={{ textAlign: 'center', padding: '22px 16px' }}>
          <Lock size={24} color="#2ec1ac" style={{ marginBottom: 6 }} />
          <h4 style={{ margin: '0 0 6px', fontSize: 16 }}>Đăng nhập để viết bình luận &amp; đánh giá</h4>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            Để đảm bảo đánh giá minh bạch từ khách hàng thật, vui lòng bấm nút <b>Đăng Nhập</b> ở góc trên cùng để gửi bình luận hoặc phản ánh.
          </p>
        </div>
      ) : (
        <form className="review-form" onSubmit={handleSubmit}>
          <div className="review-mode-tabs">
            <button
              type="button"
              className={`momo-pill-btn ${mode === 'review' ? 'active' : ''}`}
              onClick={() => setMode('review')}
            >
              <Star size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Viết bình luận / Đánh giá
            </button>
            <button
              type="button"
              className={`momo-pill-btn ${mode === 'feedback' ? 'active' : ''}`}
              onClick={() => setMode('feedback')}
            >
              <Megaphone size={14} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Gửi phản ánh / Góp ý
            </button>
          </div>

          {submittedMsg && (
            <p className="review-success" role="status">
              <CheckCircle2 size={15} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> {submittedMsg}
            </p>
          )}
          {submitErr && (
            <p className="login-error" role="alert" style={{ margin: '0 0 10px' }}>{submitErr}</p>
          )}

          <div className="review-form-fields">
            <div className="review-form-row">
              <label className="field">
                <span>Tên của bạn</span>
                <input value={name} maxLength={40} placeholder="VD: Nguyễn Văn A" onChange={(e) => setName(e.target.value)} />
              </label>
              {mode === 'feedback' && (
                <label className="field">
                  <span>Hạng mục phản ánh</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    {FEEDBACK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className="review-rating-input">
              <span>Mức hài lòng:</span>
              <div className="star-selector">
                {[1, 2, 3, 4, 5].map((star) => {
                  const isActive = star <= (hoverRating || rating)
                  return (
                    <button
                      type="button"
                      key={star}
                      className={isActive ? 'star active' : 'star'}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`${star} sao`}
                    >
                      <Star size={18} strokeWidth={1.8} fill={isActive ? 'currentColor' : 'none'} />
                    </button>
                  )
                })}
              </div>
            </div>
            <label className="field wide">
              <span>{mode === 'feedback' ? 'Nội dung phản ánh / góp ý' : 'Nội dung bình luận'}</span>
              <textarea
                value={text}
                maxLength={500}
                rows={3}
                placeholder={mode === 'feedback'
                  ? 'Mô tả vấn đề bạn gặp phải để khách sạn xử lý kịp thời...'
                  : 'Chia sẻ trải nghiệm của bạn về phòng, dịch vụ, vị trí...'}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
          </div>
          <button type="submit" className="review-submit" disabled={!name.trim() || !text.trim()}>
            {mode === 'feedback' ? (
              <><Megaphone size={15} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Gửi phản ánh ngay</>
            ) : (
              <><Star size={15} strokeWidth={1.8} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Gửi đánh giá</>
            )}
          </button>
        </form>
      )}
    </div>
  )
}

export default HotelReviews
