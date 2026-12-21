// src/pages/AiPdfChatPage.jsx — Trợ Lý AI Khách Sạn Mây An Nhiên (hỏi đáp giá phòng, dịch vụ, hướng dẫn & điều hướng trực tiếp)
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BedDouble,
  Bot,
  Compass,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  User,
} from 'lucide-react'
import { API_BASE, apiFetch, getClientId } from '../services/api.js'

const STARTER_PROMPTS = [
  'Bảng giá các hạng phòng hiện có?',
  'Khách sạn có những tiện nghi nào?',
  'Hướng dẫn gửi bình luận & phản ánh?',
  'Cách đặt phòng, thanh toán & hủy phòng?',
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

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Xin chào quý khách! Em là **Trợ Lý Lễ Tân AI của Mây An Nhiên Hotel**.\n'
    + 'Quý khách cần tư vấn chọn phòng, xem bảng giá, tiện nghi, mã ưu đãi hay hướng dẫn đặt/hủy phòng & gửi đánh giá cứ nhắn trực tiếp cho em nhé!',
  sources: [],
  suggestions: [],
}

export default function AiPdfChatPage({ onNavigate, onNavigateSuggestion }) {
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [statusHint, setStatusHint] = useState('')
  const [messages, setMessages] = useState([WELCOME_MSG])

  const messagesEndRef = useRef(null)
  const msgCounterRef = useRef(1)
  const abortRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, streaming])

  useEffect(() => () => {
    abortRef.current?.abort()
  }, [])

  const sendQuestion = async (rawQuestion) => {
    const question = String(rawQuestion ?? input).trim()
    if (!question || streaming) return

    const seq = msgCounterRef.current++
    const userMsg = { id: `u-${seq}`, role: 'user', content: question }
    const assistantId = `a-${seq}`
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && m.content)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: 'assistant', content: '', sources: [], suggestions: [], pending: true },
    ])
    setInput('')
    setStreaming(true)
    setStatusHint('Đang tìm kiếm thông tin phù hợp...')

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch(`${API_BASE}/api/ai/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
          'X-Client-Id': getClientId(),
        },
        credentials: 'same-origin',
        signal: controller.signal,
        body: JSON.stringify({ question, history: historyPayload }),
      })

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      const state = { text: '', completed: false }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() || ''

        for (const block of blocks) {
          const lines = block.split('\n')
          let currentEvent = 'message'
          let dataStr = ''
          for (const line of lines) {
            if (line.startsWith('event:')) currentEvent = line.slice(6).trim()
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim()
          }
          if (!dataStr) continue
          let payload = null
          try {
            payload = JSON.parse(dataStr)
          } catch {
            continue
          }
          if (currentEvent === 'status') {
            setStatusHint(payload.text || 'Đang tổng hợp câu trả lời...')
          } else if (currentEvent === 'token') {
            state.text += payload.token || ''
            const snapshot = state.text
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: snapshot } : m)),
            )
          } else if (currentEvent === 'done') {
            state.completed = true
            const finalSources = payload.sources || []
            const finalSuggestions = payload.suggestions || []
            const finalText = state.text
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: finalText || m.content, sources: finalSources, suggestions: finalSuggestions, pending: false }
                  : m,
              ),
            )
          } else if (currentEvent === 'error') {
            throw new Error(payload.error || 'Lỗi AI.')
          }
        }
      }

      if (!state.completed) {
        if (!state.text) {
          throw new Error('Luồng phản hồi AI kết thúc bất ngờ.')
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: state.text, pending: false } : m)),
        )
      }
    } catch (err) {
      if (err?.name === 'AbortError') return
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: { question, history: historyPayload },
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
                  suggestions: res.data.data.suggestions || [],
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
                  content: res.data?.error || 'Xin lỗi, trợ lý AI đang bận. Vui lòng thử lại sau giây lát.',
                  sources: [],
                  suggestions: [],
                  pending: false,
                }
              : m,
          ),
        )
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setStreaming(false)
      setStatusHint('')
    }
  }

  return (
    <section className="vh-container vh-rag-page">
      <div className="vh-rag-top-bar">
        <div>
          <nav className="vh-breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={() => onNavigate?.('home')}>Trang Chủ</button>
            <span>&gt;</span>
            <span className="current">Trợ Lý AI</span>
          </nav>
        </div>
        <span className="vh-rag-provider-pill">
          <Sparkles size={13} color="#2ec1ac" />
          <span>Hỗ trợ đặt phòng &amp; dịch vụ 24/7</span>
        </span>
      </div>

      <div className="vh-rag-chat-card">
        <div className="vh-rag-chat-head">
          <div className="vh-rag-head-identity">
            <span className="vh-rag-bot-avatar">
              <Bot size={20} />
            </span>
            <div>
              <strong>Trợ Lý AI Mây An Nhiên</strong>
              <small className="vh-rag-online-status">
                <span className="vh-rag-online-dot" /> Trực tuyến · Tra cứu phòng, giá &amp; dịch vụ
              </small>
            </div>
          </div>
          <button
            type="button"
            className="vh-rag-reset-btn"
            onClick={() => {
              abortRef.current?.abort()
              setMessages([WELCOME_MSG])
            }}
          >
            <RefreshCw size={13} />
            <span>Cuộc trò chuyện mới</span>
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

                {msg.role === 'assistant' && !msg.pending && Array.isArray(msg.suggestions) && msg.suggestions.length > 0 && (
                  <div className="vh-rag-suggestions-grid">
                    {msg.suggestions.map((sug, idx) => (
                      <button
                        key={`${sug.roomId || sug.page || sug.label}-${idx}`}
                        type="button"
                        className="vh-rag-suggestion-btn"
                        onClick={() => onNavigateSuggestion?.(sug)}
                      >
                        <span className="vh-rag-suggestion-icon">
                          {sug.type === 'room' ? <BedDouble size={15} /> : <Compass size={15} />}
                        </span>
                        <span className="vh-rag-suggestion-copy">
                          <strong>{sug.label}</strong>
                          {sug.subtitle && <small>{sug.subtitle}</small>}
                        </span>
                        <ArrowRight size={14} className="vh-rag-suggestion-arrow" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="vh-rag-starters" aria-label="Câu hỏi gợi ý nhanh">
          {STARTER_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className="vh-rag-starter-chip"
              disabled={streaming}
              onClick={() => sendQuestion(q)}
            >
              <Sparkles size={12} />
              <span>{q}</span>
            </button>
          ))}
        </div>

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
            placeholder="Nhập câu hỏi về giá phòng, tiện nghi, bình luận, đặt hoặc hủy phòng..."
            disabled={streaming}
            maxLength={500}
          />
          <button type="submit" className="vh-rag-send-btn" disabled={streaming || !input.trim()}>
            {streaming ? <Loader2 size={16} className="spin" /> : <Send size={15} />}
            <span>Gửi</span>
          </button>
        </form>
      </div>
    </section>
  )
}
