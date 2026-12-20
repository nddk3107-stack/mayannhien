// src/pages/AiPdfChatPage.jsx — Trợ lý AI PDF Chatbot & Hỏi đáp Khách sạn (LangChain RAG Architecture)
import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Database,
  FileText,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { API_BASE, apiFetch, getClientId } from '../services/api.js'

const STARTER_PROMPTS = [
  'Khách sạn nào giá dưới 1.5 triệu?',
  'Chính sách nhận phòng, trả phòng và thanh toán?',
  'Các mã giảm giá hiện đang áp dụng?',
  'Tóm tắt nội dung file PDF vừa tải lên',
]

function renderFormattedText(text) {
  const lines = String(text || '').split('\n')
  return lines.map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g)
    return (
      <div key={i} style={{ minHeight: line.trim() ? undefined : 8 }}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={j}>{part.slice(2, -2)}</strong>
          }
          return <span key={j}>{part}</span>
        })}
      </div>
    )
  })
}

function SourcesAccordion({ sources }) {
  const [open, setOpen] = useState(false)
  if (!Array.isArray(sources) || sources.length === 0) return null

  return (
    <div className="vh-rag-sources">
      <button
        type="button"
        className="vh-rag-sources-toggle"
        onClick={() => setOpen((v) => !v)}
      >
        <FileText size={14} color="#2ec1ac" />
        <span>Nguồn trích dẫn ({sources.length} đoạn khớp)</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {open && (
        <div className="vh-rag-sources-list">
          {sources.map((src, idx) => (
            <div key={`${src.id || idx}-${idx}`} className="vh-rag-source-item">
              <div className="vh-rag-source-head">
                <strong>
                  [{idx + 1}] {src.docName}
                </strong>
                <span className="vh-rag-source-badge">
                  Trang {src.pageNumber} · Khớp {src.confidence}%
                </span>
              </div>
              <p>{src.excerpt}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AiPdfChatPage({ onNavigate, notify }) {
  const [documents, setDocuments] = useState([])
  const [providerLabel, setProviderLabel] = useState('Mây An Nhiên RAG Engine')
  const [scopeDocId, setScopeDocId] = useState('all')
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [statusHint, setStatusHint] = useState('')
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Xin chào! Tôi là **Trợ lý AI PDF & Khách sạn Mây An Nhiên**.\n\n• Tải lên bất kỳ tài liệu **PDF, TXT hoặc MD** nào (bảng giá, hợp đồng, brochure, báo cáo...) ở cột bên trái để hỏi đáp kèm **trích dẫn số trang chính xác**.\n• Hoặc hỏi trực tiếp về **phòng trống, giá phòng, mã giảm giá và chính sách** của hệ thống khách sạn.',
      sources: [],
    },
  ])

  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)

  const loadDocuments = async () => {
    const res = await apiFetch('/api/ai/documents')
    if (res.ok && res.data?.data) {
      setDocuments(res.data.data.documents || [])
      if (res.data.data.provider?.label) {
        setProviderLabel(res.data.data.provider.label)
      }
    }
  }

  useEffect(() => {
    loadDocuments()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, streaming])

  const handleFilesUpload = async (fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    setUploading(true)
    try {
      const formData = new FormData()
      for (const f of files.slice(0, 5)) {
        formData.append('files', f)
      }
      const res = await apiFetch('/api/ai/ingest', {
        method: 'POST',
        body: formData,
        timeoutMs: 45000,
      })
      if (!res.ok) {
        notify?.(res.data?.error || 'Không thể tải và đọc tài liệu PDF.')
        return
      }
      const ingested = res.data?.data?.ingested || []
      setDocuments(res.data?.data?.documents || [])
      if (ingested.length > 0) {
        const first = ingested[0]
        setScopeDocId(first.document.id)
        const totalChunks = ingested.reduce((s, x) => s + (x.chunksCreated || 0), 0)
        notify?.(`Đã lập chỉ mục ${ingested.length} tệp (${totalChunks} đoạn văn bản) thành công!`)
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            role: 'assistant',
            content: `Đã đọc và lập chỉ mục xong tài liệu **${first.document.name}** (${first.pagesParsed} trang · ${first.chunksCreated} đoạn văn bản).\nBạn có thể đặt câu hỏi ngay hoặc nhấn *"Tóm tắt nội dung file PDF vừa tải lên"*!`,
            sources: [],
          },
        ])
      }
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeleteDoc = async (doc) => {
    const res = await apiFetch(`/api/ai/documents/${encodeURIComponent(doc.id)}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      notify?.(res.data?.error || 'Không thể xóa tài liệu.')
      return
    }
    setDocuments(res.data?.data?.documents || [])
    if (scopeDocId === doc.id) setScopeDocId('all')
    notify?.(`Đã xóa tài liệu "${doc.name}".`)
  }

  const sendQuestion = async (rawText) => {
    const question = String(rawText ?? input).trim()
    if (!question || streaming) return

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: question }
    const assistantId = `a-${Date.now() + 1}`
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: 'assistant', content: '', sources: [], pending: true },
    ])
    setInput('')
    setStreaming(true)
    setStatusHint('Đang tìm kiếm ngữ cảnh liên quan...')

    try {
      const response = await fetch(`${API_BASE}/api/ai/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Client-Id': getClientId(),
        },
        credentials: 'same-origin',
        body: JSON.stringify({ question, scopeDocId, history: historyPayload }),
      })

      if (!response.ok || !response.body) {
        throw new Error('SSE unavailable')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      let accText = ''
      let finalSources = []
      let currentEvent = 'message'

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() || ''

        for (const block of blocks) {
          const lines = block.split('\n')
          currentEvent = 'message'
          let dataStr = ''
          for (const line of lines) {
            if (line.startsWith('event:')) currentEvent = line.slice(6).trim()
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim()
          }
          if (!dataStr) continue
          try {
            const payload = JSON.parse(dataStr)
            if (currentEvent === 'status' && payload.text) {
              setStatusHint(payload.text)
            } else if (currentEvent === 'token' && payload.token) {
              setStatusHint('')
              accText += payload.token
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: accText, pending: false } : m,
                ),
              )
            } else if (currentEvent === 'done') {
              finalSources = payload.sources || []
              if (payload.provider) setProviderLabel(payload.provider)
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: accText || m.content, sources: finalSources, pending: false }
                    : m,
                ),
              )
            } else if (currentEvent === 'error') {
              throw new Error(payload.error || 'Lỗi AI')
            }
          } catch {
            // ignore partial parse
          }
        }
      }
    } catch {
      // Fallback to standard JSON endpoint
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: { question, scopeDocId, history: historyPayload },
        timeoutMs: 30000,
      })
      if (res.ok && res.data?.data) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: res.data.data.answer,
                  sources: res.data.data.sources || [],
                  pending: false,
                }
              : m,
          ),
        )
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: res.data?.error || 'Không thể kết nối máy chủ AI lúc này. Vui lòng thử lại.',
                  sources: [],
                  pending: false,
                }
              : m,
          ),
        )
      }
    } finally {
      setStreaming(false)
      setStatusHint('')
    }
  }

  const activeScopeName =
    scopeDocId === 'all'
      ? 'Tất cả Tài liệu PDF & Khách sạn'
      : scopeDocId === 'system-hotels'
        ? 'Dữ liệu Khách sạn & Phòng (SQLite)'
        : documents.find((d) => d.id === scopeDocId)?.name || 'Tài liệu đã chọn'

  return (
    <section className="vh-container" style={{ paddingTop: 8 }}>
      <div className="vh-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>TRỢ LÝ AI PDF &amp; KHÁCH SẠN</h1>
          <nav className="vh-breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={() => onNavigate?.('home')}>TRANG CHỦ</button>
            <span>&gt;</span>
            <span className="current">TRỢ LÝ AI PDF (RAG)</span>
          </nav>
        </div>

        <span className="vh-rag-provider-pill">
          <Sparkles size={14} color="#2ec1ac" />
          <span>{providerLabel}</span>
        </span>
      </div>

      <div className="vh-rag-layout">
        {/* CỘT TRÁI: KHO TÀI LIỆU PDF & NGỮ CẢNH */}
        <aside className="vh-rag-sidebar">
          <div className="vh-rag-card">
            <h2 className="vh-rag-card-title">
              <Upload size={16} color="#2ec1ac" /> Tải Tài Liệu PDF / Văn Bản
            </h2>
            <p className="vh-rag-card-desc">
              Tải lên bảng giá, nội quy, hợp đồng hoặc brochure PDF để AI đọc hiểu và trả lời kèm trích dẫn trang.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.csv,application/pdf,text/plain"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => handleFilesUpload(e.target.files)}
            />

            <div
              className={`vh-rag-dropzone ${dragOver ? 'drag-over' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' && !uploading) fileInputRef.current?.click() }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                if (!uploading) handleFilesUpload(e.dataTransfer.files)
              }}
            >
              {uploading ? (
                <>
                  <Loader2 size={24} color="#2ec1ac" className="spin" />
                  <strong>Đang đọc PDF &amp; tách đoạn RAG...</strong>
                </>
              ) : (
                <>
                  <Upload size={24} color="#2ec1ac" />
                  <strong>Chọn hoặc kéo thả file PDF</strong>
                  <small>Hỗ trợ PDF, TXT, MD · Tối đa 10MB/tệp</small>
                </>
              )}
            </div>
          </div>

          <div className="vh-rag-card">
            <h2 className="vh-rag-card-title">
              <Database size={16} color="#2ec1ac" /> Phạm Vi Tra Cứu ({documents.length} PDF)
            </h2>

            <div className="vh-rag-doc-list">
              <button
                type="button"
                className={`vh-rag-doc-item ${scopeDocId === 'all' ? 'active' : ''}`}
                onClick={() => setScopeDocId('all')}
              >
                <Sparkles size={15} color="#2ec1ac" />
                <div>
                  <strong>Tất cả nguồn tri thức</strong>
                  <small>Tài liệu PDF + Dữ liệu khách sạn</small>
                </div>
              </button>

              <button
                type="button"
                className={`vh-rag-doc-item ${scopeDocId === 'system-hotels' ? 'active' : ''}`}
                onClick={() => setScopeDocId('system-hotels')}
              >
                <Database size={15} color="#2ec1ac" />
                <div>
                  <strong>Dữ liệu Khách sạn (SQLite)</strong>
                  <small>Phòng, giá, mã ưu đãi &amp; chính sách</small>
                </div>
              </button>

              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className={`vh-rag-doc-row ${scopeDocId === doc.id ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="vh-rag-doc-select"
                    onClick={() => setScopeDocId(doc.id)}
                  >
                    <FileText size={15} color="#dc3545" />
                    <div>
                      <strong title={doc.name}>{doc.name}</strong>
                      <small>{doc.pageCount} trang · {doc.chunkCount} đoạn</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="vh-rag-doc-del"
                    onClick={() => handleDeleteDoc(doc)}
                    title="Xóa tài liệu này"
                    aria-label={`Xóa ${doc.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              {documents.length === 0 && (
                <p className="vh-rag-empty-hint">
                  Chưa có file PDF nào được tải lên. Bạn vẫn có thể hỏi ngay về phòng &amp; dịch vụ khách sạn!
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* CỘT PHẢI: KHUNG CHAT STREAMING */}
        <div className="vh-rag-chat-card">
          <div className="vh-rag-chat-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="vh-rag-bot-avatar">
                <Bot size={18} />
              </span>
              <div>
                <strong>Hội Thoại Trợ Lý AI</strong>
                <small>Đang tra cứu: {activeScopeName}</small>
              </div>
            </div>

            <button
              type="button"
              className="vh-btn-outline"
              style={{ padding: '6px 12px', fontSize: 13 }}
              onClick={() => {
                setMessages([
                  {
                    id: `reset-${Date.now()}`,
                    role: 'assistant',
                    content: 'Đã tạo cuộc trò chuyện mới. Bạn muốn tra cứu thông tin gì từ tài liệu PDF hoặc hệ thống khách sạn?',
                    sources: [],
                  },
                ])
              }}
            >
              <RotateCcw size={14} /> Làm mới
            </button>
          </div>

          <div className="vh-rag-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`vh-rag-msg ${msg.role}`}>
                <span className="vh-rag-msg-icon">
                  {msg.role === 'user' ? <User size={15} /> : <Bot size={15} />}
                </span>
                <div className="vh-rag-msg-bubble">
                  {msg.pending && !msg.content ? (
                    <span className="vh-rag-typing">
                      <Loader2 size={14} className="spin" /> {statusHint || 'Đang tổng hợp câu trả lời...'}
                    </span>
                  ) : (
                    <div className="vh-rag-msg-text">{renderFormattedText(msg.content)}</div>
                  )}
                  {msg.role === 'assistant' && !msg.pending && (
                    <SourcesAccordion sources={msg.sources} />
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Gợi ý nhanh */}
          <div className="vh-rag-starters">
            {STARTER_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="vh-city-chip"
                disabled={streaming}
                onClick={() => sendQuestion(q)}
              >
                <MessageSquare size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {q}
              </button>
            ))}
          </div>

          {/* Ô nhập câu hỏi */}
          <form
            className="vh-rag-input-bar"
            onSubmit={(e) => {
              e.preventDefault()
              sendQuestion()
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Đặt câu hỏi về file PDF đã tải lên hoặc phòng khách sạn..."
              disabled={streaming}
              maxLength={600}
            />
            <button
              type="submit"
              className="vh-btn-teal"
              disabled={streaming || !input.trim()}
              style={{ minHeight: 42, padding: '0 20px' }}
            >
              {streaming ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
              <span>Gửi</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
