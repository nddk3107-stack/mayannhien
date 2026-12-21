// server/routes-ai.js — Trợ lý AI Khách sạn Mây An Nhiên
import express from 'express'
import { answerWithRag, getActiveRagProvider } from './rag-engine.js'

export const aiRouter = express.Router()

// GET /api/ai/status — Trạng thái cấu hình Trợ lý AI
aiRouter.get('/status', (_req, res) => {
  const provider = getActiveRagProvider()
  return res.json({
    ok: true,
    data: {
      hasApiKey: provider.hasExternalLlm,
      provider: provider.label,
      ragMode: provider.mode,
      hasExternalLlm: provider.hasExternalLlm,
    },
  })
})

// POST /api/ai/chat — Hỏi đáp AI trả JSON kèm nguồn trích dẫn & đường dẫn gợi ý
aiRouter.post('/chat', async (req, res) => {
  try {
    const question = String(req.body?.question || '').trim()
    const history = Array.isArray(req.body?.history) ? req.body.history : []
    if (!question) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập câu hỏi.' })
    }
    const result = await answerWithRag({ question, history })
    return res.json({ ok: true, data: result })
  } catch (err) {
    console.error('[ai.chat] Lỗi:', err)
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi khi xử lý câu hỏi AI.' })
  }
})

// POST /api/ai/chat/stream — Streaming SSE theo thời gian thực
aiRouter.post('/chat/stream', async (req, res) => {
  const question = String(req.body?.question || '').trim()
  const history = Array.isArray(req.body?.history) ? req.body.history : []

  if (!question) {
    return res.status(400).json({ ok: false, error: 'Vui lòng nhập câu hỏi.' })
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()

  const sendEvent = (event, payload) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
  }

  try {
    sendEvent('status', { stage: 'retrieving', text: 'Đang tra cứu thông tin khách sạn...' })
    const result = await answerWithRag({ question, history })

    const words = result.answer.split(/(\s+)/)
    let i = 0
    const step = 4
    while (i < words.length) {
      if (res.writableEnded) break
      const token = words.slice(i, i + step).join('')
      sendEvent('token', { token })
      i += step
      await new Promise((r) => setTimeout(r, 18))
    }

    sendEvent('done', {
      sources: result.sources,
      suggestions: result.suggestions || [],
      provider: result.provider,
      retrievedCount: result.retrievedCount,
    })
    return res.end()
  } catch (err) {
    sendEvent('error', { error: err?.message || 'Không thể xử lý câu hỏi AI.' })
    return res.end()
  }
})
