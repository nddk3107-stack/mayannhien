// server/rag-engine.js — Hotel RAG Knowledge & AI Assistant Engine
// Phương thức chính: gọi AI API qua Gateway (AI_BASE_URL + API Key, mặc định claude-haiku-4-5)
// kết hợp dữ liệu thực tế từ SQLite (phòng, giá, tiện nghi, ưu đãi, liên hệ) + Local RAG dự phòng khi mất mạng.
import { listHotels, listRooms, listPromotions, getContactInfo } from './db.js'

/* ------------------------------------------------------- Provider Detection */
function getCustomBaseUrl() {
  return String(process.env.ANTHROPIC_BASE_URL || process.env.AI_BASE_URL || '').trim().replace(/\/+$/, '')
}

function getActiveApiKey() {
  const candidates = [
    process.env.ANTHROPIC_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.OPENAI_API_KEY,
  ]
  for (const raw of candidates) {
    const k = String(raw || '').trim()
    if (k.startsWith('sk-ant-') && k.length > 30) return k
  }
  return ''
}

export function getActiveRagProvider() {
  if (getActiveApiKey()) {
    return {
      mode: 'anthropic',
      label: `AI Assistant (${process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5'})`,
      hasExternalLlm: true,
    }
  }
  return {
    mode: 'local-rag',
    label: 'Mây An Nhiên Local RAG Engine',
    hasExternalLlm: false,
  }
}

/* ------------------------------------------------------- Text Normalization */
const STOP_WORDS = new Set([
  'va', 'cua', 'cho', 'voi', 'tai', 'la', 'co', 'khong', 'duoc', 'trong', 'cac', 'nhung',
  'mot', 'hai', 'ba', 'nay', 'kia', 'do', 'thi', 'ma', 'hay', 'hoac', 'neu', 'khi', 'den',
  'tu', 've', 'theo', 'nhu', 'de', 'da', 'dang', 'se', 'bi', 'boi', 'toi', 'ban', 'chung',
  'xin', 'vui', 'long', 'hoi', 'biet', 'gi', 'nao', 'sao', 'the', 'and', 'for', 'with',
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

/* -------------------------------------------- Live Hotel Knowledge Builder */
function formatMoney(v) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(v) || 0)} vnđ`
}

function buildLiveHotelChunks() {
  const hotels = listHotels()
  const rooms = listRooms()
  const promos = listPromotions()
  const contact = getContactInfo()
  const primaryHotel = hotels[0] || {
    id: 'hotel-1',
    name: 'Mây An Nhiên Hotel',
    location: 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng',
  }
  const addressStr = contact?.address || primaryHotel.location || 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng'
  const hotlineStr = (contact?.phones || []).map((p) => `${p.number}${p.label ? ` (${p.label})` : ''}`).join(' · ') || '1900 1833'
  const emailStr = (contact?.emails || []).map((e) => e.email).join(' · ') || 'hotro@mayannhien.vn'
  const chunks = []

  // Mỗi hạng phòng đang hiển thị trên web kèm đường dẫn trực tiếp
  rooms.forEach((r, idx) => {
    const amenities = Array.isArray(r.amenities) ? r.amenities : []
    const content = [
      `Hạng phòng tại Mây An Nhiên Hotel: ${r.name}.`,
      `Giá niêm yết: ${formatMoney(r.price)}/đêm.`,
      `Loại giường: ${r.bedType || '1 giường đôi lớn'}${r.sizeSqm ? ` · Diện tích: ${r.sizeSqm} m²` : ''}.`,
      `Sức chứa: tối đa ${r.maxAdults || 2} người lớn${r.maxChildren > 0 ? `, ${r.maxChildren} trẻ em` : ''}.`,
      `Chính sách: ${r.breakfast ? 'Bao gồm bữa sáng' : 'Chưa gồm bữa sáng'}${r.freeCancellation ? ' · Miễn phí hủy phòng' : ''}.`,
      `Giờ nhận phòng: ${r.checkinTime || '14:00'} · Giờ trả phòng: ${r.checkoutTime || '12:00'}.`,
      amenities.length ? `Tiện nghi: ${amenities.join(', ')}.` : '',
      `Địa chỉ khách sạn: ${addressStr}.`,
    ].filter(Boolean).join('\n')

    chunks.push({
      id: `room-kb-${r.id}`,
      docId: 'system-hotels',
      docName: 'Hạng phòng Mây An Nhiên Hotel',
      pageNumber: idx + 1,
      chunkIndex: idx,
      content,
      tokens: tokenize(content),
      type: 'room',
      action: {
        type: 'room',
        roomId: r.id,
        hotelId: r.hotelId || primaryHotel.id,
        label: r.name,
        subtitle: `${formatMoney(r.price)}/đêm · ${r.bedType || 'Giường tiêu chuẩn'}`,
        price: r.price,
        route: `#/rooms?roomId=${encodeURIComponent(r.id)}`,
      },
    })
  })

  if (rooms.length > 0) {
    const sortedByPrice = [...rooms].sort((a, b) => a.price - b.price)
    const minP = sortedByPrice[0]
    const maxP = sortedByPrice[sortedByPrice.length - 1]
    const priceListText = [
      `Bảng giá đầy đủ ${rooms.length} hạng phòng tại Mây An Nhiên Hotel (từ ${formatMoney(minP.price)} đến ${formatMoney(maxP.price)}/đêm):`,
      ...sortedByPrice.map(
        (r) => `• ${r.name}: ${formatMoney(r.price)}/đêm (${r.bedType || 'Giường tiêu chuẩn'}, tối đa ${r.maxAdults || 2} người lớn${r.breakfast ? ', có bữa sáng' : ''}${r.freeCancellation ? ', miễn phí hủy' : ''})`,
      ),
    ].join('\n')
    chunks.push({
      id: 'hotel-kb-prices',
      docId: 'system-hotels',
      docName: 'Bảng giá các hạng phòng Mây An Nhiên Hotel',
      pageNumber: 1,
      chunkIndex: 95,
      content: priceListText,
      tokens: tokenize(priceListText),
      type: 'policy',
      action: {
        type: 'page',
        page: 'hotel',
        label: 'Xem danh sách phòng & lọc giá',
        subtitle: `${rooms.length} hạng phòng từ ${formatMoney(minP.price)}/đêm`,
        route: '#/hotel',
      },
    })
  }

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
      type: 'policy',
      action: {
        type: 'page',
        page: 'home',
        section: 'promo-section',
        label: 'Xem mã ưu đãi đặt phòng',
        subtitle: `${promos.length} mã giảm giá đang áp dụng`,
        route: '#/home',
      },
    })
  }

  const facilitiesText = [
    'Tiện nghi và dịch vụ có sẵn tại Mây An Nhiên Hotel:',
    '• Wi-Fi tốc độ cao cáp quang miễn phí toàn bộ sảnh, hồ bơi và phòng nghỉ.',
    '• Điều hòa 2 chiều Inverter lọc không khí hiện đại.',
    '• Hồ bơi vô cực ngoài trời nước ấm (mở cửa 06:00 – 21:00 hàng ngày).',
    '• Nhà hàng & Buffet sáng Á - Âu miễn phí theo tiêu chuẩn hạng phòng.',
    '• Spa & chăm sóc sức khỏe (massage thảo dược, xông hơi khô - ướt).',
    '• Dịch vụ đưa đón sân bay riêng & bãi đỗ xe rộng rãi có bảo vệ 24/7.',
  ].join('\n')
  chunks.push({
    id: 'hotel-kb-facilities',
    docId: 'system-hotels',
    docName: 'Tiện nghi & Dịch vụ Mây An Nhiên Hotel',
    pageNumber: 1,
    chunkIndex: 96,
    content: facilitiesText,
    tokens: tokenize(facilitiesText),
    type: 'policy',
    action: {
      type: 'page',
      page: 'facilities',
      label: 'Xem tất cả tiện nghi & dịch vụ',
      subtitle: 'Hồ bơi, Spa, Buffet sáng, Wi-Fi, Đưa đón sân bay',
      route: '#/facilities',
    },
  })

  const reviewGuideText = [
    'Hướng dẫn bình luận, đánh giá và gửi báo cáo / phản ánh dịch vụ tại Mây An Nhiên Hotel:',
    '• Bước 1: Đăng nhập tài khoản (bằng Google hoặc Email đã đăng ký).',
    '• Bước 2: Mở bất kỳ hạng phòng nào (trang Chi tiết phòng hoặc Xác nhận đặt phòng) rồi kéo xuống mục "Đánh giá & Phản ánh từ khách hàng".',
    '• Bước 3: Chọn tab "Viết bình luận / Đánh giá" (chia sẻ trải nghiệm) HOẶC tab "Gửi phản ánh / Góp ý" (báo cáo sự cố theo hạng mục: Phòng ốc, Vệ sinh, Dịch vụ / Nhân viên, Tiện nghi / Wi-Fi, Khác).',
    '• Bước 4: Chọn số sao hài lòng (1–5 sao), nhập nội dung và bấm gửi. Khách đã từng đặt phòng sẽ có nhãn "Đã xác thực đặt phòng" và quản trị viên sẽ phản hồi chính thức ngay bên dưới.',
  ].join('\n')
  chunks.push({
    id: 'hotel-kb-reviews-guide',
    docId: 'system-hotels',
    docName: 'Hướng dẫn Bình luận, Đánh giá & Báo cáo phản ánh',
    pageNumber: 1,
    chunkIndex: 97,
    content: reviewGuideText,
    tokens: tokenize(reviewGuideText),
    type: 'policy',
    action: {
      type: 'page',
      page: 'hotel',
      label: 'Tới trang Phòng để bình luận & phản ánh',
      subtitle: 'Chọn phòng bất kỳ → mục Đánh giá & Phản ánh',
      route: '#/hotel',
    },
  })

  const bookingPolicyText = [
    'Hướng dẫn đặt phòng, thanh toán, hủy phòng và hoàn tiền tại Mây An Nhiên Hotel:',
    `• Thời gian nhận phòng (Check-in): từ ${contact?.checkinTime || '14:00'} · Thời gian trả phòng (Check-out): trước ${contact?.checkoutTime || '12:00'}.`,
    '• Thanh toán trực tiếp: Chuyển khoản tự động qua SePay VietQR 24/7 (quét mã QR mọi ngân hàng, tự động xác nhận và gửi email biên nhận).',
    '• Check-in nhanh bằng mã QR: Sau khi đặt phòng, vào mục "Phòng Đã Đặt" để tải Phiếu đặt phòng (PDF) có mã QR quét tại quầy lễ tân.',
    '• Hướng dẫn hủy đặt phòng & hoàn tiền: Vào mục "Phòng Đã Đặt" → bấm nút "Hủy đặt phòng". Nếu đơn đã thanh toán, hệ thống sẽ hiện hướng dẫn liên hệ qua Facebook hoặc Hotline kèm mã đơn để được hoàn tiền nhanh nhất.',
  ].join('\n')
  chunks.push({
    id: 'hotel-kb-booking-policy',
    docId: 'system-hotels',
    docName: 'Hướng dẫn Đặt phòng, Thanh toán & Hủy phòng',
    pageNumber: 1,
    chunkIndex: 98,
    content: bookingPolicyText,
    tokens: tokenize(bookingPolicyText),
    type: 'policy',
    action: {
      type: 'page',
      page: 'bookings',
      label: 'Mở mục Phòng Đã Đặt & Hủy phòng',
      subtitle: 'Xem đơn, tải PDF check-in hoặc hủy đặt phòng',
      route: '#/bookings',
    },
  })

  const socialsStr = (contact?.socials || [])
    .filter((s) => s.url && s.url !== '#')
    .map((s) => `${s.label}: ${s.url}`)
    .join(' · ')

  const contactText = [
    'Thông tin liên hệ, địa chỉ và hỗ trợ 24/7 của Mây An Nhiên Hotel:',
    `• Địa chỉ: ${addressStr}.`,
    `• Hotline hỗ trợ 24/7: ${hotlineStr}.`,
    `• Email hỗ trợ: ${emailStr}.`,
    socialsStr ? `• Kênh mạng xã hội chính thức: ${socialsStr}.` : '',
    '• Khách hàng cũng có thể gửi tin nhắn trực tiếp cho lễ tân ngay tại trang Liên Hệ để được phản hồi qua email.',
  ].filter(Boolean).join('\n')
  chunks.push({
    id: 'hotel-kb-policy',
    docId: 'system-hotels',
    docName: 'Liên hệ & Hỗ trợ Mây An Nhiên Hotel',
    pageNumber: 1,
    chunkIndex: 100,
    content: contactText,
    tokens: tokenize(contactText),
    type: 'policy',
    action: {
      type: 'page',
      page: 'contact',
      label: 'Mở trang Liên Hệ & Gửi tin nhắn',
      subtitle: `${hotlineStr} · ${emailStr}`,
      route: '#/contact',
    },
  })

  const aboutText = [
    'Giới thiệu Mây An Nhiên Hotel:',
    `• ${contact?.description || 'Mây An Nhiên Hotel là khách sạn nghỉ dưỡng 5 sao bên bờ biển Mỹ Khê, TP. Đà Nẵng với hơn 120 phòng nghỉ cao cấp, hơn 12.000 khách hàng hài lòng và đội ngũ lễ tân phục vụ 24/7.'}`,
  ].join('\n')
  chunks.push({
    id: 'hotel-kb-about',
    docId: 'system-hotels',
    docName: 'Giới thiệu Mây An Nhiên Hotel',
    pageNumber: 1,
    chunkIndex: 101,
    content: aboutText,
    tokens: tokenize(aboutText),
    type: 'policy',
    action: {
      type: 'page',
      page: 'about',
      label: 'Xem trang Giới Thiệu khách sạn',
      subtitle: 'Thông tin tổng quan Mây An Nhiên Hotel',
      route: '#/about',
    },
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

  const coverage = matchedUnique / Math.max(new Set(queryTokens).size, 1)
  score *= (0.55 + coverage * 0.9)

  if (queryBigrams.length > 0) {
    const chunkBigrams = new Set(makeBigrams(chunkTokens))
    let biHits = 0
    for (const bg of queryBigrams) {
      if (chunkBigrams.has(bg)) biHits += 1
    }
    score += biHits * 1.4
  }

  const normChunk = stripAccents(chunkContent)
  if (queryNorm.length >= 4 && normChunk.includes(queryNorm)) {
    score += 2.8
  }

  return score
}

function retrieveRelevantChunks(question, { topK = 5, candidates = null } = {}) {
  const qTokens = tokenize(question)
  const qBigrams = makeBigrams(qTokens)
  const qNorm = stripAccents(question).trim()
  const pool = candidates || buildLiveHotelChunks()

  const maxPriceMatch = qNorm.match(/(?:duoi|nho hon|toi da|<=?)\s*(\d+(?:[.,]\d+)?)\s*(trieu|tr|k|nghin|ngan|vnd|d\b)?/)
  let maxBudgetVnd = 0
  if (maxPriceMatch) {
    const val = parseFloat(maxPriceMatch[1].replace(',', '.'))
    const unit = maxPriceMatch[2] || ''
    if (unit.startsWith('tr')) maxBudgetVnd = val * 1_000_000
    else if (unit === 'k' || unit.startsWith('ngh') || unit.startsWith('nga')) maxBudgetVnd = val * 1_000
    else maxBudgetVnd = val < 100 ? val * 1_000_000 : val
  }

  const scored = pool.map((ch) => {
    let lex = scoreLexicalBM25(qTokens, qBigrams, qNorm, ch.tokens, ch.content)
    if (maxBudgetVnd > 0 && ch.type === 'room' && ch.action?.price) {
      if (Number(ch.action.price) <= maxBudgetVnd) lex += 4.5
      else lex *= 0.25
    }
    return { ...ch, score: lex }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored.filter((s) => s.score > 0.25).slice(0, topK)
}

/* ----------------------------------------------------- LLM / Local Answer */
async function callExternalLlm({ question, allChunks, matchedChunks, history }) {
  const apiKey = getActiveApiKey()
  if (!apiKey) return null

  const systemPrompt = [
    'Bạn là Trợ lý Lễ tân AI chuyên nghiệp, ấm áp và lịch sự của Mây An Nhiên Hotel (Biển Mỹ Khê, Đà Nẵng).',
    'PHONG CÁCH & QUY TẮC TRẢ LỜI:',
    '1. Xưng hô lịch sự ("Mây An Nhiên" hoặc "mình" và gọi khách là "bạn" hoặc "quý khách"), văn phong tự nhiên như nhân viên khách sạn 5 sao. KHÔNG dùng từ ngữ kỹ thuật như SQLite, RAG, API, database, nguồn trích dẫn.',
    '2. Trả lời đúng trọng tâm câu hỏi, bố cục rõ ràng (dùng tiêu đề in đậm **...** và gạch đầu dòng gọn gàng). Khi khách hỏi bảng giá phòng, liệt kê đầy đủ và sắp xếp từ giá thấp đến cao.',
    '3. CHỈ sử dụng dữ liệu chính xác từ phần DỮ LIỆU WEBSITE bên dưới. TUYỆT ĐỐI KHÔNG tự bịa thêm giá phòng, mã giảm giá, dịch vụ hay thông tin không có trên website.',
    '4. NẾU khách hỏi nội dung/dịch vụ KHÔNG CÓ trên website (ví dụ: thuê xe máy, vé máy bay, nhà hàng ngoài, thú cưng nếu không ghi, thời tiết, chuyện ngoài lề...):',
    '   - Trả lời lịch sự và thẳng thắn rằng thông tin/dịch vụ đó hiện **chưa có trên website Mây An Nhiên Hotel**.',
    '   - Gợi ý khéo léo 2–3 hướng hỗ trợ có sẵn trên web (xem hạng phòng & bảng giá, tiện nghi khách sạn, mã ưu đãi, hoặc liên hệ trực tiếp lễ tân qua Hotline/Facebook để được hỗ trợ thêm).',
    '5. Khi có phòng hoặc mục phù hợp trên web, kết thúc bằng 1 câu ngắn mời khách bấm vào thẻ đường dẫn ngay bên dưới để xem chi tiết.',
  ].join('\n')

  const recentHistory = (Array.isArray(history) ? history : []).slice(-6)
  const fullCatalog = (allChunks || [])
    .map((m, idx) => `[Mục ${idx + 1}: ${m.docName}]\n${m.content}`)
    .join('\n\n')
  const topMatchedNote = matchedChunks?.length
    ? `\n\nCÁC MỤC KHỚP TỪ KHÓA NHẤT:\n${matchedChunks.map((m) => `- ${m.action?.label || m.docName}`).join('\n')}`
    : ''
  const userMessage = `DỮ LIỆU WEBSITE MÂY AN NHIÊN HOTEL:\n${fullCatalog}${topMatchedNote}\n\nCÂU HỎI CỦA KHÁCH HÀNG:\n${question}`

  const base = getCustomBaseUrl() || 'https://1gw.gwai.cloud'
  const endpoint = base.endsWith('/v1/messages')
    ? base
    : base.endsWith('/v1')
      ? `${base}/messages`
      : `${base}/v1/messages`

  const modelsToTry = [
    process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5',
    'claude-haiku-4-5',
    'claude-sonnet-4-6',
  ]

  const messages = [
    ...recentHistory.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 1200),
    })),
    { role: 'user', content: userMessage },
  ]

  for (const model of [...new Set(modelsToTry)]) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          Authorization: `Bearer ${apiKey}`,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 900,
          temperature: 0.3,
          system: systemPrompt,
          messages,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const text = Array.isArray(data?.content)
          ? data.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
          : data?.choices?.[0]?.message?.content?.trim() || ''
        if (text) return text
      } else {
        const errText = await res.text().catch(() => '')
        console.warn(`[ai] url=${endpoint} model=${model} status=${res.status}:`, errText.slice(0, 180))
      }
    } catch (err) {
      console.warn(`[ai] lỗi kết nối model=${model}:`, err?.message || err)
    }
  }

  return null
}

function synthesizeLocalGroundedAnswer({ question, matches }) {
  const qNorm = stripAccents(question).trim()

  if (/^(xin chao|chao|hello|hi|hey|alo)\b/.test(qNorm) && qNorm.length < 35) {
    return [
      'Xin chào! Tôi là **Trợ lý AI của Mây An Nhiên Hotel**.',
      '',
      'Tôi có thể hỗ trợ bạn ngay:',
      '• **Bảng giá & gợi ý hạng phòng**: Hỏi theo tên phòng (Deluxe, Suite, Family, Standard...) hoặc tầm giá để đi thẳng tới trang đặt phòng.',
      '• **Tiện nghi & dịch vụ**: Hồ bơi vô cực, Spa, buffet sáng, Wi-Fi, đưa đón sân bay.',
      '• **Hướng dẫn bình luận, đánh giá & gửi báo cáo / phản ánh** dịch vụ.',
      '• **Đặt phòng, thanh toán SePay VietQR, hủy phòng & hoàn tiền**.',
      '',
      'Bạn có thể bấm trực tiếp vào các đường dẫn gợi ý bên dưới để tới đúng mục cần tìm!',
    ].join('\n')
  }

  if (!matches || matches.length === 0) {
    return [
      'Xin lỗi, nội dung bạn hỏi hiện **chưa có thông tin trên website Mây An Nhiên Hotel**.',
      '',
      'Bạn có thể tham khảo các hướng hỗ trợ có sẵn trên web như:',
      '• **Bảng giá & chọn phòng:** hỏi *"giá phòng"*, *"phòng view biển"*, *"phòng dưới 1.5 triệu"*.',
      '• **Tiện nghi & dịch vụ:** hỏi *"tiện nghi khách sạn có gì?"*.',
      '• **Bình luận & báo cáo phản ánh:** hỏi *"hướng dẫn bình luận"* hoặc *"cách gửi phản ánh"*.',
      '• **Đặt phòng, hủy phòng & liên hệ lễ tân 24/7:** hỏi *"cách hủy phòng hoàn tiền"* hoặc *"liên hệ khách sạn"*.',
      '',
      'Bạn cũng có thể bấm trực tiếp các đường dẫn gợi ý bên dưới để tới đúng mục cần tìm!',
    ].join('\n')
  }

  const lines = ['Dưới đây là thông tin thực tế tại **Mây An Nhiên Hotel**:']
  for (const m of matches.slice(0, 3)) {
    const maxLines = m.id === 'hotel-kb-prices' ? 14 : 5
    lines.push(`• ${m.content.split('\n').slice(0, maxLines).join('\n  ')}`)
  }
  return lines.join('\n')
}

export async function answerWithRag({ question, history = [] }) {
  const cleanQuestion = String(question || '').trim()
  if (!cleanQuestion) {
    throw new Error('Vui lòng nhập câu hỏi để trợ lý AI trả lời.')
  }

  const allChunks = buildLiveHotelChunks()
  const matches = retrieveRelevantChunks(cleanQuestion, { topK: 5, candidates: allChunks })

  const providerInfo = getActiveRagProvider()
  let answer = null
  let usedProvider = providerInfo.label

  if (providerInfo.hasExternalLlm) {
    try {
      answer = await callExternalLlm({
        question: cleanQuestion,
        allChunks,
        matchedChunks: matches,
        history,
      })
    } catch {
      answer = null
    }
  }

  if (!answer) {
    answer = synthesizeLocalGroundedAnswer({ question: cleanQuestion, matches })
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
    action: m.action || null,
  }))

  const isNotOnWebReply = /khong co tren website|chua co thong tin tren website|khong co thong tin.*tren website/i.test(stripAccents(answer))

  const seenKeys = new Set()
  const suggestions = []
  if (!isNotOnWebReply) {
    for (const m of matches) {
      if (!m.action) continue
      const key = m.action.roomId || m.action.page || m.action.label
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      suggestions.push(m.action)
    }
  }

  if (suggestions.length === 0) {
    suggestions.push(
      { type: 'page', page: 'hotel', label: 'Xem danh sách phòng & bảng giá', subtitle: 'Chọn hạng phòng & gửi bình luận', route: '#/hotel' },
      { type: 'page', page: 'facilities', label: 'Tiện nghi & dịch vụ khách sạn', subtitle: 'Hồ bơi, Spa, Buffet sáng, Wi-Fi', route: '#/facilities' },
      { type: 'page', page: 'bookings', label: 'Phòng đã đặt & Hủy phòng', subtitle: 'Quản lý đơn & phiếu check-in PDF', route: '#/bookings' },
      { type: 'page', page: 'contact', label: 'Liên hệ lễ tân 24/7', subtitle: 'Hotline, email & gửi tin nhắn', route: '#/contact' },
    )
  }

  return {
    answer,
    sources,
    suggestions,
    provider: usedProvider,
    retrievedCount: matches.length,
  }
}
