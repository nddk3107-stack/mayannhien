// src/components/FloatingAiWidget.jsx — Nút & hộp chat AI nhanh góc màn hình
import { useState } from 'react'
import { Bot, FileText, Loader2, Maximize2, MessageCircle, Send, X } from 'lucide-react'
import { apiFetch } from '../services/api.js'

export default function FloatingAiWidget({ page, onOpenFullChat }) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'w-init',
      role: 'assistant',
      content: 'Xin chào! Bạn cần hỏi về giá phòng, ưu đãi hay nội dung file PDF đã tải lên?',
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
                title="Mở toàn màn hình để tải file PDF"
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
                {m.sourcesCount > 0 && (
                  <small className="vh-ai-float-src">
                    <FileText size={11} /> Dựa trên {m.sourcesCount} nguồn trích dẫn
                  </small>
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
              <FileText size={13} /> Tải file PDF &amp; hỏi đáp chi tiết →
            </button>
          </div>

          <form className="vh-ai-float-form" onSubmit={handleSend}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi nhanh về phòng hoặc PDF..."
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
