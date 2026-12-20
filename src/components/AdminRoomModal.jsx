// src/components/AdminRoomModal.jsx — Modal Thêm / Sửa / Xóa phòng & Tải ảnh phòng dành riêng cho Admin
import { useState, useEffect, useRef } from 'react'
import { X, Upload, Plus, Trash2, ImagePlus, Check, Loader2 } from 'lucide-react'
import { apiFetch } from '../services/api.js'

const EMPTY_FORM = {
  hotelId: 'hotel-1',
  name: '',
  price: 1500000,
  bedType: '1 giường đôi lớn',
  sizeSqm: 32,
  maxAdults: 2,
  maxChildren: 1,
  totalRooms: 5,
  checkinTime: '14:00',
  checkoutTime: '12:00',
  breakfast: true,
  freeCancellation: true,
  amenitiesText: 'Wi-Fi miễn phí, Điều hòa, TV màn hình phẳng, Tủ lạnh mini, Vòi hoa sen',
  images: [],
}

export default function AdminRoomModal({
  open,
  mode = 'edit', // 'create' | 'edit'
  room = null,
  defaultHotelId = 'hotel-1',
  hotels = [],
  onClose,
  onSaved,
  notify,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setError('')
    setImageUrlInput('')
    if (mode === 'edit' && room) {
      setForm({
        hotelId: room.hotelId || defaultHotelId || 'hotel-1',
        name: room.name || '',
        price: Number(room.price) || 1500000,
        bedType: room.bedType || '1 giường đôi lớn',
        sizeSqm: room.sizeSqm ?? 32,
        maxAdults: Number(room.maxAdults) || 2,
        maxChildren: Number(room.maxChildren) || 0,
        totalRooms: Number(room.totalRooms) || 5,
        checkinTime: room.checkinTime || '14:00',
        checkoutTime: room.checkoutTime || '12:00',
        breakfast: Boolean(room.breakfast),
        freeCancellation: Boolean(room.freeCancellation),
        amenitiesText: Array.isArray(room.amenities) ? room.amenities.join(', ') : '',
        images: Array.isArray(room.images) ? [...room.images] : [],
      })
    } else {
      setForm({
        ...EMPTY_FORM,
        hotelId: defaultHotelId || hotels[0]?.id || 'hotel-1',
      })
    }
  }, [open, mode, room, defaultHotelId, hotels])

  if (!open) return null

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }))
    setError('')
  }

  const handleUploadFiles = async (event) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return
    setUploading(true)
    setError('')
    const uploadedUrls = []

    try {
      for (const file of files) {
        const fd = new FormData()
        fd.append('image', file)
        const res = await fetch('/api/admin/rooms/upload-image', {
          method: 'POST',
          headers: { 'X-Requested-With': 'fetch' },
          credentials: 'same-origin',
          body: fd,
        })
        const json = await res.json().catch(() => null)
        if (!res.ok || !json?.data?.url) {
          throw new Error(json?.error || `Không tải được ảnh "${file.name}".`)
        }
        uploadedUrls.push(json.data.url)
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }))
      notify?.(`Đã tải lên ${uploadedUrls.length} ảnh phòng.`)
    } catch (err) {
      setError(err.message || 'Lỗi khi tải ảnh lên máy chủ.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim()
    if (!trimmed) return
    if (!/^(\/|https?:\/\/)/i.test(trimmed)) {
      setError('URL ảnh phải bắt đầu bằng https://, http:// hoặc /uploads/.')
      return
    }
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }))
    setImageUrlInput('')
    setError('')
  }

  const handleRemoveImage = (idx) => {
    setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }))
  }

  const handleSetCover = (idx) => {
    setForm((prev) => {
      const next = [...prev.images]
      const [picked] = next.splice(idx, 1)
      next.unshift(picked)
      return { ...prev, images: next }
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.name.trim()) {
      setError('Vui lòng nhập tên hạng phòng.')
      return
    }
    const price = Number(form.price)
    if (!Number.isInteger(price) || price < 10000) {
      setError('Giá phòng phải là số nguyên từ 10.000 ₫ trở lên.')
      return
    }

    const amenities = form.amenitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const payload = {
      hotelId: form.hotelId || 'hotel-1',
      name: form.name.trim(),
      price,
      bedType: form.bedType.trim() || '1 giường đôi lớn',
      sizeSqm: form.sizeSqm ? Number(form.sizeSqm) : '',
      maxAdults: Number(form.maxAdults) || 2,
      maxChildren: Number(form.maxChildren) || 0,
      totalRooms: Number(form.totalRooms) || 5,
      checkinTime: form.checkinTime || '14:00',
      checkoutTime: form.checkoutTime || '12:00',
      breakfast: Boolean(form.breakfast),
      freeCancellation: Boolean(form.freeCancellation),
      amenities,
      images: form.images,
      isActive: true,
    }

    setSaving(true)
    setError('')
    try {
      const isEdit = mode === 'edit' && room?.id
      const res = await apiFetch(
        isEdit ? `/api/admin/rooms/${encodeURIComponent(room.id)}` : '/api/admin/rooms',
        { method: isEdit ? 'PATCH' : 'POST', body: payload },
      )
      if (!res.ok) {
        setError(res.data?.error || 'Không thể lưu thông tin phòng.')
        return
      }
      notify?.(isEdit ? `Đã cập nhật phòng "${payload.name}".` : `Đã thêm phòng mới "${payload.name}".`)
      onSaved?.(res.data?.data)
      onClose?.()
    } catch {
      setError('Lỗi kết nối máy chủ. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!room?.id) return
    const ok = window.confirm(`Bạn có chắc muốn xóa (ngừng kinh doanh) phòng "${room.name}"?`)
    if (!ok) return
    setDeleting(true)
    setError('')
    try {
      const res = await apiFetch(`/api/admin/rooms/${encodeURIComponent(room.id)}`, { method: 'DELETE' })
      if (!res.ok) {
        setError(res.data?.error || 'Không thể xóa phòng.')
        return
      }
      notify?.(`Đã xóa phòng "${room.name}".`)
      onSaved?.(null)
      onClose?.()
    } catch {
      setError('Lỗi kết nối máy chủ.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      className="login-overlay"
      role="presentation"
      onClick={onClose}
      style={{ zIndex: 1300 }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'edit' ? 'Sửa thông tin phòng' : 'Thêm phòng mới'}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--bg-surface, #fff)',
          color: 'var(--text-primary, #1e293b)',
          width: 'min(720px, 95vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 14,
          padding: 24,
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
            {mode === 'edit' ? `Sửa thông tin phòng` : 'Thêm hạng phòng mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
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

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Tên phòng & Giá */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label className="vh-field">
              <span>Tên hạng phòng *</span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="VD: Phòng Suite View Biển"
                required
              />
            </label>
            <label className="vh-field">
              <span>Giá mỗi đêm (₫) *</span>
              <input
                type="number"
                min={10000}
                step={10000}
                value={form.price}
                onChange={(e) => updateField('price', e.target.value)}
                required
              />
            </label>
          </div>

          {/* Giường, diện tích, số lượng */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <label className="vh-field">
              <span>Loại giường *</span>
              <input
                type="text"
                value={form.bedType}
                onChange={(e) => updateField('bedType', e.target.value)}
                placeholder="1 giường đôi lớn"
                required
              />
            </label>
            <label className="vh-field">
              <span>Diện tích (m²)</span>
              <input
                type="number"
                min={1}
                value={form.sizeSqm}
                onChange={(e) => updateField('sizeSqm', e.target.value)}
              />
            </label>
            <label className="vh-field">
              <span>Số lượng phòng</span>
              <input
                type="number"
                min={1}
                max={500}
                value={form.totalRooms}
                onChange={(e) => updateField('totalRooms', e.target.value)}
              />
            </label>
          </div>

          {/* Sức chứa & Giờ nhận trả */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
            <label className="vh-field">
              <span>Người lớn tối đa</span>
              <input
                type="number"
                min={1}
                max={50}
                value={form.maxAdults}
                onChange={(e) => updateField('maxAdults', e.target.value)}
              />
            </label>
            <label className="vh-field">
              <span>Trẻ em tối đa</span>
              <input
                type="number"
                min={0}
                max={50}
                value={form.maxChildren}
                onChange={(e) => updateField('maxChildren', e.target.value)}
              />
            </label>
            <label className="vh-field">
              <span>Giờ nhận phòng</span>
              <input
                type="text"
                value={form.checkinTime}
                onChange={(e) => updateField('checkinTime', e.target.value)}
                placeholder="14:00"
              />
            </label>
            <label className="vh-field">
              <span>Giờ trả phòng</span>
              <input
                type="text"
                value={form.checkoutTime}
                onChange={(e) => updateField('checkoutTime', e.target.value)}
                placeholder="12:00"
              />
            </label>
          </div>

          {/* Chính sách */}
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', padding: '4px 0' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
              <input
                type="checkbox"
                checked={form.breakfast}
                onChange={(e) => updateField('breakfast', e.target.checked)}
              />
              Bao gồm bữa sáng
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
              <input
                type="checkbox"
                checked={form.freeCancellation}
                onChange={(e) => updateField('freeCancellation', e.target.checked)}
              />
              Miễn phí hủy phòng
            </label>
          </div>

          {/* Tiện nghi */}
          <label className="vh-field">
            <span>Tiện nghi (cách nhau bằng dấu phẩy)</span>
            <textarea
              rows={2}
              value={form.amenitiesText}
              onChange={(e) => updateField('amenitiesText', e.target.value)}
              placeholder="Wi-Fi miễn phí, Điều hòa, Bồn tắm, Ban công..."
            />
          </label>

          {/* Quản lý ảnh phòng */}
          <div style={{
            border: '1px dashed #2ec1ac',
            borderRadius: 10,
            padding: 14,
            background: 'rgba(46, 193, 172, 0.04)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
                <ImagePlus size={17} color="#2ec1ac" /> Ảnh phòng ({form.images.length})
              </strong>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleUploadFiles}
                />
                <button
                  type="button"
                  className="vh-btn-teal"
                  style={{ padding: '7px 14px', fontSize: 13 }}
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? <><Loader2 size={14} className="spin" /> Đang tải...</> : <><Upload size={14} /> Tải ảnh từ máy</>}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Hoặc dán URL ảnh (https://...)"
                style={{
                  flex: 1,
                  height: 36,
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  padding: '0 10px',
                  fontSize: 13.5,
                }}
              />
              <button
                type="button"
                className="vh-btn-outline"
                style={{ padding: '0 12px', fontSize: 13 }}
                onClick={handleAddImageUrl}
              >
                <Plus size={14} /> Thêm URL
              </button>
            </div>

            {form.images.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                Chưa có ảnh nào. Bấm "Tải ảnh từ máy" hoặc dán URL ảnh ở trên.
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
                {form.images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    style={{
                      position: 'relative',
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: idx === 0 ? '2px solid #2ec1ac' : '1px solid #e2e8f0',
                      aspectRatio: '4/3',
                      background: '#f1f5f9',
                    }}
                  >
                    <img
                      src={url}
                      alt={`Ảnh phòng ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    {idx === 0 && (
                      <span style={{
                        position: 'absolute',
                        top: 4,
                        left: 4,
                        background: '#2ec1ac',
                        color: '#fff',
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 4,
                      }}>
                        Ảnh bìa
                      </span>
                    )}
                    <div style={{
                      position: 'absolute',
                      bottom: 4,
                      right: 4,
                      display: 'flex',
                      gap: 4,
                    }}>
                      {idx !== 0 && (
                        <button
                          type="button"
                          title="Đặt làm ảnh bìa"
                          onClick={() => handleSetCover(idx)}
                          style={{
                            border: 0,
                            background: 'rgba(15, 23, 42, 0.72)',
                            color: '#fff',
                            borderRadius: 4,
                            width: 24,
                            height: 24,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Check size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Xóa ảnh"
                        onClick={() => handleRemoveImage(idx)}
                        style={{
                          border: 0,
                          background: 'rgba(220, 38, 38, 0.85)',
                          color: '#fff',
                          borderRadius: 4,
                          width: 24,
                          height: 24,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="login-error" role="alert" style={{ margin: 0 }}>{error}</p>}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
            {mode === 'edit' && room?.id ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                style={{
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#dc2626',
                  borderRadius: 6,
                  padding: '9px 14px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Trash2 size={15} /> {deleting ? 'Đang xóa...' : 'Xóa phòng'}
              </button>
            ) : <span />}

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="vh-btn-outline" onClick={onClose} disabled={saving}>
                Hủy
              </button>
              <button type="submit" className="vh-btn-teal" disabled={saving || uploading} style={{ padding: '9px 22px' }}>
                {saving ? 'Đang lưu...' : (mode === 'edit' ? 'Lưu thay đổi' : 'Thêm phòng mới')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
