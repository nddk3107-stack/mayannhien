// src/components/FloatingAiWidget.jsx — Nút & hộp chat AI nhanh góc màn hình (kèm link gợi ý bấm được)
import { useState } from 'react'
import { ArrowRight, Bot, BedDouble, Loader2, Maximize2, MessageCircle, Send, Tag, X } from 'lucide-react'
import { apiFetch } from '../services/api.js'

export default function FloatingAiWidget({ page, onOpenFullChat, onNavigateSuggestion }) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'w-init',
      role: 'assistant',
      content: 'Xin chào quý khách! Em có thể hỗ trợ tư vấn phòng, bảng giá, tiện nghi, mã ưu đãi hoặc hướng dẫn đặt/hủy phòng ngay ạ.',
      suggestions: [
        { type: 'page', page: 'hotel', label: 'Xem tất cả hạng phòng', subtitle: 'Khám phá phòng & giá trực tiếp' },
      ],
    },
  ])

  if (page === 'ai-chat' || page === 'admin' || page === 'staff/scanner') return null

  const handleSend = async (e) => {
    e.preventDefault()
    const q = input.trim()
    if (!q || loading) return
    setInput('')
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', content: q }])
    setLoading(true)
    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: { question: q, scopeDocId: 'all' },
        timeoutMs: 25000,
      })
      const reply = res.ok && res.data?.data?.answer
        ? res.data.data.answer
        : (res.data?.error || 'Không thể kết nối AI lúc này.')
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          sourcesCount: res.data?.data?.sources?.length || 0,
          suggestions: Array.isArray(res.data?.data?.suggestions) ? res.data.data.suggestions : [],
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="vh-ai-float-root">
      {open && (
        <div className="vh-ai-float-panel" role="dialog" aria-label="Trợ lý AI nhanh">
          <div className="vh-ai-float-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bot size={18} />
              <strong>Trợ Lý AI Mây An Nhiên</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                title="Mở toàn màn hình"
                onClick={() => { setOpen(false); onOpenFullChat?.() }}
              >
                <Maximize2 size={15} />
              </button>
              <button type="button" title="Đóng" onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="vh-ai-float-body">
            {messages.map((m) => (
              <div key={m.id} className={`vh-ai-float-msg ${m.role}`}>
                <div style={{ whiteSpace: 'pre-line' }}>{m.content.replace(/\*\*/g, '')}</div>

                {Array.isArray(m.suggestions) && m.suggestions.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                    {m.suggestions.map((sug, idx) => (
                      <button
                        key={`${sug.roomId || sug.page || sug.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          onNavigateSuggestion?.(sug)
                          setOpen(false)
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid #2ec1ac',
                          background: 'rgba(46, 193, 172, 0.08)',
                          color: '#0f766e',
                          cursor: 'pointer',
                          fontSize: 12.5,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                          {sug.type === 'room' ? <BedDouble size={14} style={{ flexShrink: 0 }} /> : <Tag size={14} style={{ flexShrink: 0 }} />}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <strong style={{ display: 'block', fontSize: 12.5 }}>{sug.label}</strong>
                            {sug.subtitle && <small style={{ color: '#475569', fontSize: 11 }}>{sug.subtitle}</small>}
                          </span>
                        </span>
                        <ArrowRight size={14} style={{ flexShrink: 0 }} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="vh-ai-float-msg assistant">
                <Loader2 size={14} className="spin" /> Đang tìm câu trả lời...
              </div>
            )}
          </div>

          <div className="vh-ai-float-pdf-bar">
            <button
              type="button"
              onClick={() => { setOpen(false); onOpenFullChat?.() }}
            >
              <Bot size={13} /> Mở Trợ lý AI toàn màn hình →
            </button>
          </div>

          <form className="vh-ai-float-form" onSubmit={handleSend}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về giá phòng, tiện nghi, hướng dẫn..."
              disabled={loading}
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Gửi">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className="vh-ai-float-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label="Mở Trợ lý AI"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span>Trợ lý AI</span>
      </button>
    </div>
  )
}
