// server/rag-engine.js — Agentic RAG PDF & Hotel Knowledge Engine
// Kiến trúc theo mẫu mayooear/ai-pdf-chatbot-langchain:
//   1. Ingestion Graph: PDF/TXT/MD -> Trích xuất theo trang -> RecursiveTextSplitter -> Lưu chỉ mục SQLite (+ Vector Embedding nếu có API Key)
//   2. Retrieval Graph: Router -> Hybrid Search (PDF Chunks + SQLite Hotel Catalog) -> LLM (OpenAI/Gemini) hoặc Grounded Extractive Synthesis
//   3. Citations: Trả về trích dẫn chính xác tên tài liệu, số trang, điểm khớp và đoạn trích.
import crypto from 'node:crypto'
import { db, listHotels, listRooms, listPromotions } from './db.js'

/* ------------------------------------------------------------------ Schema */
export function ensureRagTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_documents (
      id            TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      mime_type     TEXT NOT NULL DEFAULT 'application/pdf',
      size_bytes    INTEGER NOT NULL DEFAULT 0,
      page_count    INTEGER NOT NULL DEFAULT 1,
      chunk_count   INTEGER NOT NULL DEFAULT 0,
      uploaded_by   TEXT NOT NULL DEFAULT 'guest',
      created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    CREATE TABLE IF NOT EXISTS ai_chunks (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_id         TEXT NOT NULL REFERENCES ai_documents(id) ON DELETE CASCADE,
      page_number    INTEGER NOT NULL DEFAULT 1,
      chunk_index    INTEGER NOT NULL DEFAULT 0,
      content        TEXT NOT NULL,
      norm_tokens    TEXT NOT NULL DEFAULT '[]',
      embedding_json TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_ai_chunks_doc ON ai_chunks(doc_id, page_number);
  `)
}

ensureRagTables()

/* ------------------------------------------------------- Provider Detection */
function getRealOpenAIKey() {
  const k = String(process.env.OPENAI_API_KEY || '').trim()
  return k.startsWith('sk-') && k.length > 20 ? k : ''
}

function getRealGeminiKey() {
  const k = String(process.env.GEMINI_API_KEY || '').trim()
  if (!k || k.includes('MAYAN-2026-AUTONOMOUS')) return ''
  return k.startsWith('AIza') && k.length > 25 ? k : ''
}

export function getActiveRagProvider() {
  if (getRealOpenAIKey()) {
    return {
      mode: 'openai',
      label: `OpenAI (${process.env.OPENAI_MODEL || 'gpt-4o-mini'}) + LangChain RAG`,
      hasExternalLlm: true,
    }
  }
  if (getRealGeminiKey()) {
    return {
      mode: 'gemini',
      label: `Google Gemini (${process.env.GEMINI_MODEL || 'gemini-2.0-flash'}) + RAG`,
      hasExternalLlm: true,
    }
  }
  return {
    mode: 'local-rag',
    label: 'Mây An Nhiên Local RAG Engine (Zero-Hallucination)',
    hasExternalLlm: false,
  }
}

/* ------------------------------------------------------- Text Normalization */
const STOP_WORDS = new Set([
  'va', 'cua', 'cho', 'voi', 'tai', 'la', 'co', 'khong', 'duoc', 'trong', 'cac', 'nhung',
  'mot', 'hai', 'ba', 'nay', 'kia', 'do', 'thi', 'ma', 'hay', 'hoac', 'neu', 'khi', 'den',
  'tu', 've', 'theo', 'nhu', 'de', 'da', 'dang', 'se', 'bi', 'boi', 'toi', 'ban', 'chung',
  'xin', 'vui', 'long', 'hoi', 'cho', 'biet', 'gi', 'nao', 'sao', 'the', 'and', 'for', 'with',
  'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had', 'what', 'when', 'where',
])

export function stripAccents(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export function tokenize(text) {
  const norm = stripAccents(text)
  const raw = norm.match(/[a-z0-9]{2,}/g) || []
  const tokens = raw.filter((t) => !STOP_WORDS.has(t))
  return tokens.length > 0 ? tokens : raw
}

function makeBigrams(tokens) {
  const out = []
  for (let i = 0; i < tokens.length - 1; i += 1) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`)
  }
  return out
}

/* -------------------------------------------------------- PDF & Text Parser */
export async function extractPagesFromBuffer(buffer, originalName = '', mimeType = '') {
  const lower = String(originalName).toLowerCase()
  const isPdf = mimeType === 'application/pdf' || lower.endsWith('.pdf')

  if (isPdf) {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
    })
    const pdf = await loadingTask.promise
    const pages = []
    for (let p = 1; p <= pdf.numPages; p += 1) {
      const page = await pdf.getPage(p)
      const content = await page.getTextContent()
      let lastY = null
      const lines = []
      let currentLine = []
      for (const item of content.items || []) {
        const str = String(item.str || '')
        if (!str) continue
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
          lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim())
          currentLine = [str]
        } else {
          currentLine.push(str)
        }
        lastY = y
      }
      if (currentLine.length) {
        lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim())
      }
      const text = lines.filter(Boolean).join('\n').trim()
      if (text) {
        pages.push({ pageNumber: p, text })
      }
    }
    return { pageCount: pdf.numPages || pages.length || 1, pages }
  }

  // Plain text / Markdown / CSV / JSON
  const rawText = Buffer.from(buffer).toString('utf8').replace(/\r\n/g, '\n').trim()
  if (!rawText) return { pageCount: 1, pages: [] }
  const VIRTUAL_PAGE = 2600
  const pages = []
  let idx = 0
  let pageNum = 1
  while (idx < rawText.length) {
    pages.push({ pageNumber: pageNum, text: rawText.slice(idx, idx + VIRTUAL_PAGE).trim() })
    idx += VIRTUAL_PAGE
    pageNum += 1
  }
  return { pageCount: pages.length, pages }
}

/* ------------------------------------------- Recursive Character Text Split */
export function splitTextRecursive(text, { chunkSize = 720, chunkOverlap = 120 } = {}) {
  const clean = String(text || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  if (!clean) return []
  if (clean.length <= chunkSize) return [clean]

  const separators = ['\n\n', '\n', '. ', '; ', ' ']
  const chunks = []
  let start = 0

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length)
    if (end < clean.length) {
      let bestCut = -1
      for (const sep of separators) {
        const pos = clean.lastIndexOf(sep, end)
        if (pos > start + Math.floor(chunkSize * 0.45)) {
          bestCut = pos + sep.length
          break
        }
      }
      if (bestCut > start) end = bestCut
    }
    const piece = clean.slice(start, end).trim()
    if (piece) chunks.push(piece)
    if (end >= clean.length) break
    start = Math.max(end - chunkOverlap, start + 1)
  }
  return chunks
}

/* ----------------------------------------------------- Optional Embeddings */
async function computeEmbedding(text) {
  const openaiKey = getRealOpenAIKey()
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: text.slice(0, 4000),
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const vec = data?.data?.[0]?.embedding
        if (Array.isArray(vec)) return vec
      }
    } catch { /* fallback to lexical */ }
  }

  const geminiKey = getRealGeminiKey()
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: { parts: [{ text: text.slice(0, 4000) }] },
          }),
        },
      )
      if (res.ok) {
        const data = await res.json()
        const vec = data?.embedding?.values
        if (Array.isArray(vec)) return vec
      }
    } catch { /* fallback to lexical */ }
  }
  return null
}

function cosineSim(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0
  let dot = 0
  let magA = 0
  let magB = 0
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i]
    magA += a[i] * a[i]
    magB += b[i] * b[i]
  }
  if (magA === 0 || magB === 0) return 0
  return dot / (Math.sqrt(magA) * Math.sqrt(magB))
}

/* --------------------------------------------------------- Ingestion Graph */
export async function ingestDocument({ buffer, originalName, mimeType, sizeBytes, uploadedBy = 'guest' }) {
  ensureRagTables()
  const { pageCount, pages } = await extractPagesFromBuffer(buffer, originalName, mimeType)

  if (!pages.length) {
    throw new Error('Không trích xuất được nội dung văn bản từ tệp này (có thể file PDF là ảnh scan chưa OCR hoặc file rỗng).')
  }

  const docId = `doc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`
  const preparedChunks = []
  let idx = 0

  for (const page of pages) {
    const pieces = splitTextRecursive(page.text, { chunkSize: 720, chunkOverlap: 120 })
    for (const content of pieces) {
      const tokens = tokenize(content)
      preparedChunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: idx,
        content,
        normTokens: JSON.stringify(tokens),
        embeddingJson: null,
      })
      idx += 1
    }
  }

  // Optionally compute dense vector embeddings (cap to first 40 chunks to keep ingest snappy)
  if (getRealOpenAIKey() || getRealGeminiKey()) {
    for (let i = 0; i < Math.min(preparedChunks.length, 40); i += 1) {
      const vec = await computeEmbedding(preparedChunks[i].content)
      if (vec) preparedChunks[i].embeddingJson = JSON.stringify(vec)
    }
  }

  db.exec('BEGIN')
  try {
    db.prepare(`
      INSERT INTO ai_documents (id, original_name, mime_type, size_bytes, page_count, chunk_count, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(docId, originalName, mimeType || 'application/pdf', Number(sizeBytes) || buffer.length, pageCount, preparedChunks.length, uploadedBy)

    const insertChunk = db.prepare(`
      INSERT INTO ai_chunks (doc_id, page_number, chunk_index, content, norm_tokens, embedding_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    for (const ch of preparedChunks) {
      insertChunk.run(docId, ch.pageNumber, ch.chunkIndex, ch.content, ch.normTokens, ch.embeddingJson)
    }
    db.exec('COMMIT')
  } catch (err) {
    try { db.exec('ROLLBACK') } catch { /* ignore */ }
    throw err
  }

  const doc = db.prepare('SELECT * FROM ai_documents WHERE id = ?').get(docId)
  return {
    document: formatDocRow(doc),
    pagesParsed: pageCount,
    chunksCreated: preparedChunks.length,
  }
}

function formatDocRow(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    chunkCount: row.chunk_count,
    uploadedBy: row.uploaded_by,
    createdAt: row.created_at,
  }
}

export function listRagDocuments() {
  ensureRagTables()
  return db.prepare('SELECT * FROM ai_documents ORDER BY created_at DESC').all().map(formatDocRow)
}

export function deleteRagDocument(docId) {
  ensureRagTables()
  db.prepare('DELETE FROM ai_chunks WHERE doc_id = ?').run(docId)
  const res = db.prepare('DELETE FROM ai_documents WHERE id = ?').run(docId)
  return res.changes > 0
}

/* -------------------------------------------- Live Hotel Knowledge Builder */
function formatMoney(v) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(v) || 0)} vnđ`
}

function buildLiveHotelChunks() {
  const hotels = listHotels()
  const rooms = listRooms()
  const promos = listPromotions()
  const chunks = []

  // Group rooms by hotel
  const roomsByHotel = new Map()
  for (const r of rooms) {
    if (!roomsByHotel.has(r.hotelId)) roomsByHotel.set(r.hotelId, [])
    roomsByHotel.get(r.hotelId).push(r)
  }

  hotels.forEach((h, idx) => {
    const hRooms = roomsByHotel.get(h.id) || []
    const roomDesc = hRooms.length
      ? hRooms.map((r) => `• ${r.name}: ${formatMoney(r.price)}/đêm (${r.bedType || 'Giường tiêu chuẩn'}, tối đa ${r.maxAdults || 2} người lớn${r.breakfast ? ', có bữa sáng' : ''}${r.freeCancellation ? ', miễn phí hủy' : ''})`).join('\n')
      : `• Hạng phòng tiêu chuẩn: ${formatMoney(h.price)}/đêm`
    const content = [
      `Khách sạn: ${h.name} (${h.stars || 5} sao · Điểm đánh giá ${h.rating}/10).`,
      `Địa chỉ / Khu vực: ${h.location}${h.city ? ` (${h.city})` : ''}.`,
      `Giá niêm yết từ: ${formatMoney(h.price)}/đêm.`,
      `Tiện ích nổi bật: ${(h.perks || []).join(', ') || 'Wi-Fi miễn phí, điều hòa, lễ tân 24/7'}.`,
      `Các hạng phòng hiện có:\n${roomDesc}`,
    ].join('\n')

    chunks.push({
      id: `hotel-kb-${h.id}`,
      docId: 'system-hotels',
      docName: 'Danh mục Khách sạn & Phòng (SQLite Live)',
      pageNumber: idx + 1,
      chunkIndex: idx,
      content,
      tokens: tokenize(content),
      embedding: null,
      type: 'hotel',
      hotelMeta: h,
    })
  })

  if (promos.length > 0) {
    const promoText = [
      'Mã giảm giá & Ưu đãi đặt phòng đang áp dụng tại Mây An Nhiên Hotel:',
      ...promos.map((p) => `• Mã ${p.code}: ${p.description || p.desc} (Giảm ${Math.round((p.rate || 0.1) * 100)}%)`),
    ].join('\n')
    chunks.push({
      id: 'hotel-kb-promos',
      docId: 'system-hotels',
      docName: 'Chương trình Ưu đãi & Voucher Mây An Nhiên',
      pageNumber: 1,
      chunkIndex: 99,
      content: promoText,
      tokens: tokenize(promoText),
      embedding: null,
      type: 'policy',
    })
  }

  const policyText = [
    'Chính sách đặt phòng, nhận phòng và thanh toán tại Mây An Nhiên Hotel:',
    '• Thời gian nhận phòng (Check-in): từ 14:00 · Thời gian trả phòng (Check-out): trước 12:00 trưa.',
    '• Phương thức thanh toán hỗ trợ: Chuyển khoản tự động SePay VietQR 24/7, Ví Mây An Nhiên, Ví MoMo và Thanh toán tại quầy lễ tân.',
    '• Chính sách hủy phòng: Hỗ trợ hoàn/hủy miễn phí theo điều kiện từng hạng phòng trực tiếp trong mục "Phòng Đã Đặt".',
    '• Check-in nhanh bằng mã QR: Sau khi đặt phòng, khách hàng tải Phiếu đặt phòng (PDF) có mã QR bảo mật HMAC-SHA256 để quét tại quầy lễ tân.',
    '• Tổng đài hỗ trợ 24/7: 1900 1833 · 0888 131 067 · Email: hotro@mayannhien.vn.',
  ].join('\n')
  chunks.push({
    id: 'hotel-kb-policy',
    docId: 'system-hotels',
    docName: 'Chính sách & Hỗ trợ Mây An Nhiên Hotel',
    pageNumber: 1,
    chunkIndex: 100,
    content: policyText,
    tokens: tokenize(policyText),
    embedding: null,
    type: 'policy',
  })

  return chunks
}

/* --------------------------------------------------------- Retrieval Graph */
function scoreLexicalBM25(queryTokens, queryBigrams, queryNorm, chunkTokens, chunkContent) {
  if (!queryTokens.length || !chunkTokens.length) return 0
  const tf = new Map()
  for (const t of chunkTokens) tf.set(t, (tf.get(t) || 0) + 1)

  const k1 = 1.5
  const b = 0.75
  const avgLen = 85
  const dl = chunkTokens.length

  let score = 0
  let matchedUnique = 0
  for (const qt of new Set(queryTokens)) {
    let freq = tf.get(qt) || 0
    if (freq === 0 && qt.length >= 4) {
      // Partial prefix boost for compound words
      for (const [ct, cf] of tf.entries()) {
        if (ct.startsWith(qt) || qt.startsWith(ct)) {
          freq += cf * 0.5
          break
        }
      }
    }
    if (freq > 0) {
      matchedUnique += 1
      score += (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (dl / avgLen)))
    }
  }

  // Coverage bonus
  const coverage = matchedUnique / Math.max(new Set(queryTokens).size, 1)
  score *= (0.55 + coverage * 0.9)

  // Bigram phrase boost
  if (queryBigrams.length > 0) {
    const chunkBigrams = new Set(makeBigrams(chunkTokens))
    let biHits = 0
    for (const bg of queryBigrams) {
      if (chunkBigrams.has(bg)) biHits += 1
    }
    score += biHits * 1.4
  }

  // Exact substring boost
  const normChunk = stripAccents(chunkContent)
  if (queryNorm.length >= 4 && normChunk.includes(queryNorm)) {
    score += 2.8
  }

  return score
}

async function retrieveRelevantChunks(question, { scopeDocId = 'all', topK = 5 } = {}) {
  ensureRagTables()
  const qTokens = tokenize(question)
  const qBigrams = makeBigrams(qTokens)
  const qNorm = stripAccents(question).trim()

  // Load uploaded PDF chunks from SQLite
  const sql = scopeDocId && scopeDocId !== 'all' && scopeDocId !== 'system-hotels'
    ? `SELECT c.*, d.original_name FROM ai_chunks c JOIN ai_documents d ON d.id = c.doc_id WHERE c.doc_id = ?`
    : `SELECT c.*, d.original_name FROM ai_chunks c JOIN ai_documents d ON d.id = c.doc_id`

  const rows = scopeDocId && scopeDocId !== 'all' && scopeDocId !== 'system-hotels'
    ? db.prepare(sql).all(scopeDocId)
    : db.prepare(sql).all()

  const pdfChunks = rows.map((r) => ({
    id: `pdf-${r.id}`,
    docId: r.doc_id,
    docName: r.original_name,
    pageNumber: r.page_number,
    chunkIndex: r.chunk_index,
    content: r.content,
    tokens: (() => { try { return JSON.parse(r.norm_tokens) } catch { return tokenize(r.content) } })(),
    embedding: (() => { try { return r.embedding_json ? JSON.parse(r.embedding_json) : null } catch { return null } })(),
    type: 'pdf',
  }))

  const includeHotels = scopeDocId === 'all' || scopeDocId === 'system-hotels'
  const hotelChunks = includeHotels ? buildLiveHotelChunks() : []
  const candidates = [...pdfChunks, ...hotelChunks]

  // Check if user wants a summary of uploaded PDFs
  const isSummaryQuery = /tom tat|noi dung chinh|tong quan|gioi thieu file|file nay noi gi|tai lieu nay|summary|summarize|overview/i.test(qNorm)
  if (isSummaryQuery && pdfChunks.length > 0 && scopeDocId !== 'system-hotels') {
    const picked = pdfChunks.slice(0, topK).map((ch, i) => ({
      ...ch,
      score: Math.max(0.95 - i * 0.05, 0.7),
    }))
    return { matches: picked, isSummaryQuery: true, pdfCount: pdfChunks.length }
  }

  // Optional dense query embedding if any PDF chunk has embeddings
  const hasEmbeddings = pdfChunks.some((c) => Array.isArray(c.embedding))
  const qVec = hasEmbeddings ? await computeEmbedding(question) : null

  // Parse optional price constraint (e.g. "dưới 1.5 triệu", "dưới 2000000")
  const maxPriceMatch = qNorm.match(/(?:duoi|nho hon|toi da|<=?)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|k|nghin|ngan|vnd|d\b)?/)
  let maxBudgetVnd = 0
  if (maxPriceMatch) {
    const val = parseFloat(maxPriceMatch[1].replace(',', '.'))
    const unit = maxPriceMatch[2] || ''
    if (unit.startsWith('tr')) maxBudgetVnd = val * 1_000_000
    else if (unit === 'k' || unit.startsWith('ngh') || unit.startsWith('nga')) maxBudgetVnd = val * 1_000
    else maxBudgetVnd = val < 100 ? val * 1_000_000 : val
  }

  const scored = candidates.map((ch) => {
    let lex = scoreLexicalBM25(qTokens, qBigrams, qNorm, ch.tokens, ch.content)
    if (maxBudgetVnd > 0 && ch.type === 'hotel' && ch.hotelMeta) {
      if (Number(ch.hotelMeta.price) <= maxBudgetVnd) lex += 4.5
      else lex *= 0.25
    }
    // Slight preference to uploaded PDFs when user explicitly mentions pdf / tài liệu / file
    if (ch.type === 'pdf' && /pdf|tai lieu|file|bao cao|hop dong|chuong|trang/i.test(qNorm)) {
      lex += 1.8
    }
    const vecSim = qVec && ch.embedding ? cosineSim(qVec, ch.embedding) * 6 : 0
    return { ...ch, score: lex + vecSim }
  })

  scored.sort((a, b) => b.score - a.score)
  const positive = scored.filter((s) => s.score > 0.25).slice(0, topK)

  // If user selected a specific PDF and no exact keyword hit, still return top chunks of that PDF
  if (positive.length === 0 && scopeDocId !== 'all' && pdfChunks.length > 0) {
    return {
      matches: pdfChunks.slice(0, 3).map((ch) => ({ ...ch, score: 0.4 })),
      isSummaryQuery: false,
      pdfCount: pdfChunks.length,
    }
  }

  return { matches: positive, isSummaryQuery: false, pdfCount: pdfChunks.length }
}

/* ----------------------------------------------------- LLM / Local Answer */
async function callExternalLlm({ question, contextText, history }) {
  const systemPrompt = [
    'Bạn là Trợ lý AI thông minh của hệ thống quản lý & đặt phòng khách sạn Mây An Nhiên (kiến trúc LangChain RAG).',
    'QUY TẮC BẮT BUỘC:',
    '1. Trả lời bằng tiếng Việt rõ ràng, lịch sự, súc tích và có cấu trúc (gạch đầu dòng khi liệt kê).',
    '2. CHỈ sử dụng thông tin có trong NGỮ CẢNH ĐƯỢC TRUY XUẤT bên dưới (từ file PDF người dùng tải lên và dữ liệu khách sạn thật). KHÔNG bịa số liệu, giá phòng hay điều khoản.',
    '3. Khi trích dẫn từ tài liệu PDF, hãy nêu tên tài liệu và số trang nếu có.',
    '4. Nếu ngữ cảnh không có thông tin để trả lời, hãy nói thẳng là chưa tìm thấy trong tài liệu hiện có và gợi ý người dùng tải thêm file PDF hoặc đặt câu hỏi cụ thể hơn.',
  ].join('\n')

  const recentHistory = (Array.isArray(history) ? history : []).slice(-6)
  const userMessage = `NGỮ CẢNH TRUY XUẤT:\n${contextText || '(Không tìm thấy đoạn văn bản khớp trực tiếp)'}\n\nCÂU HỎI CỦA NGƯỜI DÙNG:\n${question}`

  // 1. OpenAI
  const openaiKey = getRealOpenAIKey()
  if (openaiKey) {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...recentHistory.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || '').slice(0, 1200),
      })),
      { role: 'user', content: userMessage },
    ]
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.25,
        messages,
      }),
    })
    if (res.ok) {
      const data = await res.json()
      const text = data?.choices?.[0]?.message?.content?.trim()
      if (text) return text
    }
  }

  // 2. Google Gemini
  const geminiKey = getRealGeminiKey()
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash'
    const contents = [
      ...recentHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 1200) }],
      })),
      { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userMessage}` }] },
    ]
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: { temperature: 0.25, maxOutputTokens: 1024 },
        }),
      },
    )
    if (res.ok) {
      const data = await res.json()
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim()
      if (text) return text
    }
  }

  return null
}

function synthesizeLocalGroundedAnswer({ question, matches, isSummaryQuery, pdfCount }) {
  const qNorm = stripAccents(question).trim()

  // Direct greeting
  if (/^(xin chao|chao|hello|hi|hey|alo)\b/.test(qNorm) && qNorm.length < 35) {
    return [
      'Xin chào! Tôi là **Trợ lý AI RAG** của **Mây An Nhiên Hotel**.',
      '',
      'Tôi có thể giúp bạn:',
      '• **Đọc & hỏi đáp tài liệu PDF/TXT/MD**: Tải file ở cột bên trái (bảng giá, hợp đồng, brochure, báo cáo...) rồi đặt câu hỏi bất kỳ — tôi sẽ trả lời kèm **trích dẫn số trang chính xác**.',
      '• **Tra cứu phòng & giá khách sạn trực tiếp**: Hỏi về giá phòng, mã giảm giá, chính sách nhận/trả phòng hoặc gợi ý khách sạn theo thành phố và ngân sách.',
      pdfCount > 0
        ? `\nHiện đã có **${pdfCount} đoạn tài liệu** được lập chỉ mục sẵn sàng để tra cứu.`
        : '\nHãy thử tải lên một file PDF ở bên trái hoặc hỏi: *"Khách sạn nào giá dưới 1.5 triệu?"*',
    ].join('\n')
  }

  if (!matches || matches.length === 0) {
    return [
      'Tôi chưa tìm thấy thông tin khớp trực tiếp trong kho tài liệu PDF và dữ liệu khách sạn hiện có.',
      '',
      'Bạn có thể thử:',
      '• Tải lên file PDF / TXT chứa nội dung cần hỏi ở cột **Kho tài liệu PDF** bên trái.',
      '• Đặt câu hỏi cụ thể hơn kèm từ khóa (ví dụ: tên thành phố như *Đà Nẵng, Phú Quốc, Đà Lạt*, mức giá, mã giảm giá hoặc từ khóa có trong tài liệu PDF).',
    ].join('\n')
  }

  // Summary mode for uploaded PDF
  if (isSummaryQuery) {
    const docName = matches[0].docName
    const bullets = matches.slice(0, 4).map((m) => {
      const snippet = m.content.replace(/\s+/g, ' ').trim().slice(0, 260)
      return `• **[Trang ${m.pageNumber}]** ${snippet}${m.content.length > 260 ? '…' : ''}`
    })
    return [
      `Dưới đây là tóm tắt các ý chính trích xuất từ tài liệu **${docName}**:`,
      '',
      ...bullets,
      '',
      'Bạn có thể hỏi sâu hơn về bất kỳ mục hoặc chi tiết cụ thể nào trong tài liệu này.',
    ].join('\n')
  }

  const pdfMatches = matches.filter((m) => m.type === 'pdf')
  const hotelMatches = matches.filter((m) => m.type !== 'pdf')
  const qTokens = new Set(tokenize(question))

  const sections = []

  if (pdfMatches.length > 0) {
    sections.push('**Thông tin trích xuất từ tài liệu PDF đã tải lên:**')
    for (const m of pdfMatches.slice(0, 3)) {
      // Pick the most relevant sentences inside this chunk
      const sentences = m.content.split(/(?<=[.!?\n])\s+/).filter((s) => s.trim().length > 10)
      const rankedSentences = sentences
        .map((s) => {
          const sTokens = tokenize(s)
          const hits = sTokens.filter((t) => qTokens.has(t)).length
          return { s: s.trim(), hits }
        })
        .sort((a, b) => b.hits - a.hits)

      const bestText = (rankedSentences.slice(0, 2).map((x) => x.s).join(' ') || m.content.slice(0, 320)).trim()
      sections.push(`• **${m.docName} (Trang ${m.pageNumber})**: ${bestText}`)
    }
  }

  if (hotelMatches.length > 0) {
    if (sections.length > 0) sections.push('')
    sections.push('**Thông tin thực tế từ hệ thống Mây An Nhiên Hotel:**')
    for (const m of hotelMatches.slice(0, 3)) {
      const lines = m.content.split('\n').slice(0, 4).join('\n  ')
      sections.push(`• ${lines}`)
    }
  }

  return sections.join('\n')
}

export async function answerWithRag({ question, scopeDocId = 'all', history = [] }) {
  const cleanQuestion = String(question || '').trim()
  if (!cleanQuestion) {
    throw new Error('Vui lòng nhập câu hỏi để trợ lý AI trả lời.')
  }

  const { matches, isSummaryQuery, pdfCount } = await retrieveRelevantChunks(cleanQuestion, {
    scopeDocId,
    topK: 5,
  })

  const contextText = matches
    .map((m, idx) => `[Nguồn ${idx + 1}: ${m.docName} — Trang ${m.pageNumber}]\n${m.content}`)
    .join('\n\n---\n\n')

  const providerInfo = getActiveRagProvider()
  let answer = null
  let usedProvider = providerInfo.label

  if (providerInfo.hasExternalLlm) {
    try {
      answer = await callExternalLlm({ question: cleanQuestion, contextText, history })
    } catch {
      answer = null
    }
  }

  if (!answer) {
    answer = synthesizeLocalGroundedAnswer({
      question: cleanQuestion,
      matches,
      isSummaryQuery,
      pdfCount,
    })
    usedProvider = 'Mây An Nhiên Local RAG Engine'
  }

  const maxScore = matches.length ? Math.max(...matches.map((m) => m.score), 1) : 1
  const sources = matches.map((m) => ({
    id: m.id,
    docId: m.docId,
    docName: m.docName,
    pageNumber: m.pageNumber,
    chunkIndex: m.chunkIndex,
    type: m.type,
    confidence: Math.min(99, Math.max(45, Math.round((m.score / maxScore) * 96))),
    excerpt: m.content.slice(0, 280) + (m.content.length > 280 ? '…' : ''),
  }))

  return {
    answer,
    sources,
    provider: usedProvider,
    retrievedCount: matches.length,
    documentsCount: listRagDocuments().length,
  }
}
