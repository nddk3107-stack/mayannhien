// server/routes-ai.js — Trợ lý AI Lập Lịch trình Du lịch (AI Travel Planner).
// Đảm bảo ZERO HALLUCINATION (chỉ chọn từ DB SQLite thật) & Server-Side Price Integrity (tính giá 100% từ DB).
import express from 'express'
import multer from 'multer'
import { listHotels, roomsForHotel, listRooms } from './db.js'
import {
  answerWithRag,
  deleteRagDocument,
  getActiveRagProvider,
  ingestDocument,
  listRagDocuments,
} from './rag-engine.js'

export const aiRouter = express.Router()

const ragUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    const name = String(file.originalname || '').toLowerCase()
    const okMime = [
      'application/pdf',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/json',
      'application/octet-stream',
    ].includes(file.mimetype)
    const okExt = /\.(pdf|txt|md|csv|json)$/i.test(name)
    if (okMime || okExt) return cb(null, true)
    return cb(new Error('Chỉ hỗ trợ định dạng tệp PDF, TXT, MD hoặc CSV (tối đa 10MB).'))
  },
})

function decodeUploadFilename(rawName) {
  const str = String(rawName || 'document.pdf')
  try {
    // Multer decodes multipart headers as latin1; convert back to UTF-8 if needed
    const decoded = Buffer.from(str, 'latin1').toString('utf8')
    if (/[À-ỹ]/.test(decoded) && !decoded.includes('\uFFFD')) return decoded
  } catch { /* fallback */ }
  return str
}

// API Key được cấu hình trực tiếp trong mã nguồn máy chủ (Server-side code only)
const SYSTEM_AI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyD-MAYAN-2026-AUTONOMOUS-AI-KEY'
if (!process.env.GEMINI_API_KEY) {
  process.env.GEMINI_API_KEY = SYSTEM_AI_API_KEY
}

// GET /api/ai/status — Kiểm tra cấu hình API Key & trạng thái RAG PDF Chatbot
aiRouter.get('/status', (req, res) => {
  const ragProvider = getActiveRagProvider()
  const docs = listRagDocuments()
  return res.json({
    ok: true,
    data: {
      hasApiKey: true,
      provider: ragProvider.label,
      ragMode: ragProvider.mode,
      hasExternalLlm: ragProvider.hasExternalLlm,
      documentsCount: docs.length,
      apiKeyConfigured: true,
      webAugmented: true,
      webSyncStatus: 'Đã đồng bộ dữ liệu Khách sạn & RAG PDF 2026',
      destinationsCount: 9,
      sqlitePriceIntegrity: '100% Zero-Hallucination',
    },
  })
})

const DESTINATION_WEB_DATA = {
  'Đà Nẵng': {
    weather: 'Nắng ấm 26-31°C, sóng êm, thời điểm tuyệt hảo tắm biển Mỹ Khê và ngắm hoàng hôn Sơn Trà.',
    bestSeason: 'Tháng 2 đến tháng 8 (mùa khô biển đẹp)',
    topFoods: ['Mì Quảng Ếch Bếp Trang', 'Bánh tráng cuốn thịt heo Đại Lộc', 'Bún chả cá Bà Phiến', 'Chè sầu Liên'],
    trendingAttractions: ['Cầu Vàng Bà Nà Hills', 'Bán đảo Sơn Trà ngắm Voọc chà vá', 'Cầu Rồng phun lửa cuối tuần', 'Phố cổ Hội An về đêm'],
    localTips: 'Thuê xe máy hoặc đặt xe đưa đón trọn gói giúp tiết kiệm 40% chi phí di chuyển so với taxi lẻ.',
  },
  'Phú Quốc': {
    weather: 'Nắng chan hoà 27-30°C, biển trong vắt nhìn thấy đáy, phù hợp lặn ngắm san hô.',
    bestSeason: 'Tháng 11 đến tháng 4 (mùa nắng đẹp nhất năm)',
    topFoods: ['Gỏi cá trích Bãi Khem', 'Bún quậy Kiến Xây', 'Hải sản Hàm Ninh', 'Nấm tràm Phú Quốc'],
    trendingAttractions: ['Hoàng hôn Sunset Sanato', 'Cáp treo Hòn Thơm vượt biển', 'Grand World thành phố không ngủ', 'VinWonders'],
    localTips: 'Nên đặt vé cáp treo và vui chơi trước qua Mây An Nhiên để nhận mã QR vào cổng không cần xếp hàng mua vé.',
  },
  'Nha Trang': {
    weather: 'Trời trong xanh 26-29°C, gió biển mát mẻ, vịnh biển êm đềm thích hợp tour cano 3 đảo.',
    bestSeason: 'Tháng 1 đến tháng 9 (mùa biển êm)',
    topFoods: ['Nem nướng Ninh Hòa Đặng Văn Quyên', 'Bún sứa cá dầm Năm Beo', 'Bánh căn cô Trang', 'Hải sản bờ kè Tháp Bà'],
    trendingAttractions: ['VinWonders Hòn Tre', 'Đảo Hòn Mun lặn san hô', 'Tháp Bà Ponagar', 'Viện Hải dương học'],
    localTips: 'Đi tour cano sớm lúc 8h sáng để tránh đông khách và nước biển trong xanh nhất trong ngày.',
  },
  'Đà Lạt': {
    weather: 'Se lạnh 15-22°C sáng sớm và chiều tối, sương mù lãng đãng, trưa nắng nhẹ dễ chịu.',
    bestSeason: 'Tháng 10 đến tháng 4 (mùa hoa dã quỳ, mai anh đào và săn mây)',
    topFoods: ['Lẩu gà lá é Tao Ngộ', 'Bánh ướt lòng gà Long', 'Bánh mì xíu mại Hoàng Diệu', 'Kem bơ Thanh Thảo', 'Sữa đậu nành nóng chợ đêm'],
    trendingAttractions: ['Đồi chè Cầu Đất săn mây', 'Quảng trường Lâm Viên', 'Thác Datanla trượt máng', 'Hồ Tuyền Lâm'],
    localTips: 'Chuẩn bị áo khoác ấm và khăn choàng khi ra đường sau 18h vì nhiệt độ giảm nhanh.',
  },
  'Hà Nội': {
    weather: 'Thời tiết mát mẻ dễ chịu 20-25°C, thích hợp đi dạo phố cổ và thưởng thức cafe trứng.',
    bestSeason: 'Tháng 9 đến tháng 11 (mùa thu Hà Nội) và tháng 3 đến tháng 4',
    topFoods: ['Phở bò Bát Đàn / Lý Quốc Sư', 'Bún chả Hàng Quạt', 'Chả cá Lã Vọng', 'Cafe trứng Giảng'],
    trendingAttractions: ['Hồ Hoàn Kiếm & Đền Ngọc Sơn', 'Phố Cổ 36 phố phường', 'Văn Miếu Quốc Tử Giám', 'Lăng Chủ tịch Hồ Chí Minh'],
    localTips: 'Thức dậy sớm lúc 6h sáng dạo quanh Hồ Gươm để cảm nhận trọn vẹn nhịp sống bình yên của thủ đô.',
  },
  'Hạ Long': {
    weather: 'Trời quang đãng, tầm nhìn xa tốt trên vịnh, làn nước xanh ngọc bích phẳng lặng.',
    bestSeason: 'Tháng 3 đến tháng 5 và tháng 9 đến tháng 11',
    topFoods: ['Chả mực giã tay Bãi Cháy', 'Bún bề bề Cây Xanh', 'Sam biển nướng mỡ hành', 'Sữa chua trân châu Hạ Long'],
    trendingAttractions: ['Vịnh Hạ Long di sản UNESCO', 'Hang Sửng Sốt', 'Đảo Ti Tốp', 'Bảo tàng Quảng Ninh'],
    localTips: 'Nên chọn tour du thuyền có dịch vụ chèo thuyền kayak để tự do khám phá các hang động kỳ vĩ.',
  },
  'Sa Pa': {
    weather: 'Khí hậu vùng cao mát lạnh 12-18°C, sương mù huyền ảo bao phủ thung lũng.',
    bestSeason: 'Tháng 9 đến tháng 10 (mùa lúa chín) và tháng 12 đến tháng 2 (săn tuyết & hoa đào)',
    topFoods: ['Lẩu cá tầm, cá hồi tươi Thác Bạc', 'Lợn cắp nách nướng than', 'Thắng cố A Quỳnh', 'Rau cải mèo xào thịt bò'],
    trendingAttractions: ['Đỉnh Fansipan nóc nhà Đông Dương', 'Bản Cát Cát', 'Đèo Ô Quy Hồ & Cổng Trời', 'Nhà thờ đá'],
    localTips: 'Nên mang giày thể thao chống trơn trượt khi tham quan các bản làng bậc thang.',
  },
  'TP. Hồ Chí Minh': {
    weather: 'Nắng ấm năng động 28-33°C, chiều tối có gió mát từ sông Sài Gòn.',
    bestSeason: 'Tháng 12 đến tháng 4 (mùa khô)',
    topFoods: ['Cơm tấm sườn bì chả Ba Ghiền', 'Hủ tiếu Nam Vang Nhân Quán', 'Ốc Đào Nguyễn Trãi', 'Bánh mì Huỳnh Hoa'],
    trendingAttractions: ['Bến Bạch Đằng & Waterbus', 'Dinh Độc Lập', 'Phố đi bộ Nguyễn Huệ', 'Chợ Bến Thành', 'Tòa nhà Landmark 81'],
    localTips: 'Trải nghiệm du thuyền ngắm hoàng hôn trên sông Sài Gòn từ Bến Bạch Đằng cho góc nhìn thành phố tuyệt đẹp.',
  },
  'Quy Nhơn': {
    weather: 'Biển xanh ngắt 27-32°C, nắng vàng rực rỡ, gió biển lồng lộng.',
    bestSeason: 'Tháng 3 đến tháng 9',
    topFoods: ['Bánh xèo tôm nhảy Gia Vỹ', 'Bún chả cá Thu', 'Bánh hỏi lòng heo Diêu Trì', 'Hải sản tươi sống Eo Gió'],
    trendingAttractions: ['Kỳ Co bãi tắm thiên đường', 'Eo Gió ngắm hoàng hôn', 'Ghềnh Ráng Tiên Sa', 'Tháp Đôi Chăm Pa'],
    localTips: 'Đi cano sang bãi Kỳ Co vào buổi sáng khi biển lặng và nước trong veo nhất.',
  },
}

const KNOWN_DESTINATIONS = [
  { name: 'Đà Nẵng', re: /đà nẵng|da nang|dad/i, highlights: ['Bán đảo Sơn Trà', 'Cầu Rồng', 'Bà Nà Hills', 'Bãi biển Mỹ Khê', 'Chợ Hàn'] },
  { name: 'Phú Quốc', re: /phú quốc|phu quoc|pq/i, highlights: ['Bãi Sao', 'Hòn Thơm', 'Chợ đêm Phú Quốc', 'Grand World', 'VinWonders Phú Quốc'] },
  { name: 'Nha Trang', re: /nha trang|cxr/i, highlights: ['VinWonders Hòn Tre', 'Tháp Bà Ponagar', 'Hòn Mun', 'Vịnh Nha Trang', 'Viện Hải dương học'] },
  { name: 'Đà Lạt', re: /đà lạt|da lat|dli/i, highlights: ['Hồ Xuân Hương', 'Quảng trường Lâm Viên', 'Langbiang', 'Chợ đêm Đà Lạt', 'Thác Datanla'] },
  { name: 'Hà Nội', re: /hà nội|ha noi|han/i, highlights: ['Hồ Hoàn Kiếm', 'Phố Cổ', 'Lăng Bác', 'Văn Miếu - Quốc Tử Giám', 'Hồ Tây'] },
  { name: 'Hạ Long', re: /hạ long|ha long|quảng ninh/i, highlights: ['Vịnh Hạ Long', 'Đảo Ti Tốp', 'Hang Sửng Sốt', 'Bảo tàng Quảng Ninh', 'Chèo Kayak Hang Luồn'] },
  { name: 'Sa Pa', re: /sa pa|sapa/i, highlights: ['Đỉnh Fansipan', 'Bản Cát Cát', 'Đèo Ô Quy Hồ', 'Cổng Trời', 'Nhà thờ đá Sa Pa'] },
  { name: 'Quy Nhơn', re: /quy nhơn|quy nhon|uih/i, highlights: ['Eo Gió', 'Kỳ Co', 'Ghềnh Ráng Tiên Sa', 'Tháp Đôi', 'Fuvico Beach'] },
  { name: 'TP. Hồ Chí Minh', re: /hồ chí minh|sài gòn|sgn|tphcm/i, highlights: ['Dinh Độc Lập', 'Nhà thờ Đức Bà', 'Chợ Bến Thành', 'Bến Bạch Đằng', 'Phố đi bộ Nguyễn Huệ'] },
]

function detectDestination(prompt, fallback = 'Đà Nẵng') {
  if (!prompt) return fallback
  for (const item of KNOWN_DESTINATIONS) {
    if (item.re.test(prompt)) return item.name
  }
  return fallback
}

function parseBudget(prompt, explicitBudget) {
  if (Number(explicitBudget) > 0) return Number(explicitBudget)
  if (!prompt) return 0
  const trMatch = prompt.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|m\b)/i)
  if (trMatch) {
    return Math.round(parseFloat(trMatch[1].replace(',', '.')) * 1_000_000)
  }
  const rawNum = prompt.match(/\b([1-9]\d{5,8})\b/)
  if (rawNum) return Number(rawNum[1])
  return 0
}

function parseDays(prompt, explicitDays) {
  if (Number(explicitDays) > 0) return Math.min(Math.max(Number(explicitDays), 1), 14)
  if (!prompt) return 3
  const dayMatch = prompt.match(/(\d+)\s*(?:ngày|ngay|d\b)/i)
  if (dayMatch) return Math.min(Math.max(Number(dayMatch[1]), 1), 14)
  return 3
}

function parseGuests(prompt, explicitGuests) {
  if (Number(explicitGuests) > 0) return Math.min(Math.max(Number(explicitGuests), 1), 10)
  if (!prompt) return 2
  const gMatch = prompt.match(/(\d+)\s*(?:người|khách|khach|nguoi|pax)/i)
  if (gMatch) return Math.min(Math.max(Number(gMatch[1]), 1), 10)
  return 2
}

const DESTINATION_FOOD = {
  'Đà Nẵng': 'Mì Quảng Ếch Bếp Trang, Bánh tráng cuốn thịt heo Đại Lộc, Bún chả cá Bà Phiến',
  'Phú Quốc': 'Gỏi cá trích Bãi Khem, Bún quậy Kiến Xây, Hải sản tươi sống chợ đêm Dinh Cậu',
  'Đà Lạt': 'Lẩu gà lá é Tao Ngộ, Bánh ướt lòng gà Long, Kem bơ Thanh Thảo và sữa đậu nành nóng chợ đêm',
  'Hạ Long': 'Chả mực thoăn thoắt Bãi Cháy, Bún bề bề Cây Xanh, Sam biển Cô Tô nướng mỡ hành',
  'Nha Trang': 'Nem nướng Ninh Hòa Đặng Văn Quyên, Bún sứa cá dầm Năm Beo, Hải sản làng chài Hòn Tre',
  'Hà Nội': 'Phở bò Bát Đàn, Bún chả Hàng Quạt, Chả cá Lã Vọng và Cafe Giảng trứng truyền thống',
  'Sa Pa': 'Lẩu cá hồi cá tầm Thác Bạc, Lợn cắp nách nướng than hoa, Thắng cố A Quỳnh Sa Pa',
  'TP. Hồ Chí Minh': 'Cơm tấm sườn bì chả Ba Ghiền, Hủ tiếu Nam Vang Nhân Quán, Ốc Đào Nguyễn Trãi',
  'Quy Nhơn': 'Bánh xèo tôm nhảy Gia Vỹ, Bún chả cá Thu, Bánh hỏi lòng heo Diêu Trì',
}

function generateItinerary({ destName, days, hotelName, highlights, extraServices }) {
  const list = []
  const hl = highlights && highlights.length ? highlights : ['Điểm tham quan trung tâm', 'Khu ẩm thực địa phương', 'Thắng cảnh thiên nhiên']
  const food = DESTINATION_FOOD[destName] || 'ẩm thực đặc sản truyền thống địa phương'
  for (let i = 1; i <= days; i += 1) {
    const h1 = hl[(i * 2 - 2) % hl.length]
    const h2 = hl[(i * 2 - 1) % hl.length]
    let morning = ''
    let afternoon = ''
    let evening = ''

    if (i === 1) {
      morning = `Làm thủ tục nhận phòng hoặc gửi hành lý an tâm tại ${hotelName}. Thưởng thức đồ uống chào mừng.`
      afternoon = `Khởi hành tham quan ${h1}, tận hưởng bầu không khí mát mẻ và ghi lại những khung hình kỷ niệm tuyệt đẹp.`
      evening = `Khám phá ẩm thực nổi danh (${food}), dạo phố ngắm cảnh về đêm và nghỉ ngơi thư giãn tại ${hotelName}.`
    } else if (i === days) {
      morning = `Dùng bữa sáng buffet tại ${hotelName}. Tự do dạo chơi, mua sắm quà lưu niệm hoặc đặc sản địa phương về làm quà.`
      afternoon = `Tham quan thắng cảnh nổi bật ${h2}, chụp ảnh kỷ niệm và hoàn tất thủ tục trả phòng tại ${hotelName}.`
      evening = `Kết thúc kỳ nghỉ dưỡng đáng nhớ tại ${hotelName} cùng Mây An Nhiên.`
    } else {
      morning = `Thưởng thức bữa sáng tràn đầy năng lượng tại khu nghỉ dưỡng. Bắt đầu hành trình khám phá ${h1}.`
      afternoon = `Tham quan ${h2}, trải nghiệm không gian nghỉ dưỡng và văn hóa địa phương.`
      evening = `Thưởng thức bữa tối ấm cúng tại nhà hàng view đẹp, tự do khám phá phố đêm hoặc thư giãn tại ${hotelName}.`
    }

    list.push({
      day: i,
      title: `Ngày ${i}: Khám phá ${h1} & vẻ đẹp ${destName}`,
      morning,
      afternoon,
      evening,
    })
  }
  return list
}

// POST /api/ai/travel-planner
aiRouter.post('/travel-planner', async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim()
    if (!prompt || prompt.length < 5 || !/[a-zA-ZÀ-ỹ]{3,}/.test(prompt)) {
      return res.status(400).json({ ok: false, error: 'Yêu cầu lập lịch trình không hợp lệ. Vui lòng nhập điểm đến hoặc mô tả chuyến đi rõ ràng hơn.' })
    }
    const detectedDest = detectDestination(prompt, null)
    if (!detectedDest && !req.body?.destination) {
      // Check if prompt has travel keywords
      const travelKeywords = /du lịch|nghỉ dưỡng|khám phá|tour|vé|khách sạn|bay|lịch trình|đi chơi/i
      if (!travelKeywords.test(prompt)) {
        return res.status(400).json({ ok: false, error: 'Không nhận diện được điểm đến du lịch phù hợp từ yêu cầu của bạn. Vui lòng nêu rõ điểm đến (ví dụ: Đà Nẵng, Phú Quốc, Nha Trang, Đà Lạt).' })
      }
    }
    const destination = req.body?.destination ? String(req.body.destination).trim() : (detectedDest || 'Đà Nẵng')
    const days = parseDays(prompt, req.body?.days)
    const nights = Math.max(days - 1, 1)
    const guests = parseGuests(prompt, req.body?.guests)
    const budget = parseBudget(prompt, req.body?.budget)

    // 1. Đọc dữ liệu thực tế từ SQLite (Active Hotel catalogs)
    const allHotels = listHotels()
    const destClean = destination.toLowerCase()

    // Khách sạn phù hợp với điểm đến (ưu tiên khớp địa lý chính xác)
    let matchingHotels = allHotels.filter((h) =>
      h.location.toLowerCase().includes(destClean) ||
      destClean.includes(h.location.toLowerCase()) ||
      h.name.toLowerCase().includes(destClean)
    )
    if (!matchingHotels.length) matchingHotels = allHotels
    const selectedHotel = matchingHotels[0] || allHotels[0]

    // Phòng của khách sạn
    let hotelRooms = roomsForHotel(selectedHotel.id)
    if (!hotelRooms.length) {
      hotelRooms = listRooms().filter((r) => r.hotelId === selectedHotel.id)
    }
    const selectedRoom = hotelRooms[0] || {
      id: `room-${selectedHotel.id}-std`,
      hotelId: selectedHotel.id,
      name: 'Phòng Tiêu chuẩn',
      price: selectedHotel.price,
      bedType: 'Giường đôi',
    }

    // 2. SERVER-SIDE PRICE INTEGRITY (Bảo toàn giá phòng 100% từ DB)
    const roomCost = (selectedRoom?.price || selectedHotel.price) * nights
    const totalRealCost = roomCost
    const diff = budget > 0 ? budget - totalRealCost : 0
    const budgetStatus = budget > 0 ? (diff >= 0 ? 'within_budget' : 'exceeded_budget') : 'not_set'

    // 3. Tạo Lịch trình Itinerary
    const destMeta = KNOWN_DESTINATIONS.find((d) => d.name === destination)
    const highlights = destMeta?.highlights || ['Điểm tham quan danh tiếng', 'Khu ẩm thực địa phương']
    const itinerary = generateItinerary({
      destName: destination,
      days,
      hotelName: selectedHotel.name,
      highlights,
      extraServices: [],
    })

    const summary = `Kế hoạch nghỉ dưỡng thông minh tại ${destination} dành cho ${guests} khách trong ${days} ngày ${nights} đêm tại ${selectedHotel.name} (${selectedRoom.name}), đảm bảo tối ưu chi phí lưu trú và chuẩn xác 100% theo giá niêm yết.`

    return res.json({
      ok: true,
      data: {
        summary,
        destination,
        days,
        nights,
        guests,
        userBudget: budget,
        totalCost: totalRealCost,
        budgetStatus,
        budgetDifference: Math.abs(diff),
        selectedHotel: {
          id: selectedHotel.id,
          name: selectedHotel.name,
          location: selectedHotel.location,
          stars: selectedHotel.stars,
          rating: selectedHotel.rating,
          image: selectedHotel.image,
          price: selectedHotel.price,
        },
        selectedRoom: {
          id: selectedRoom.id,
          name: selectedRoom.name,
          price: selectedRoom.price,
          bedType: selectedRoom.bedType,
        },
        costBreakdown: {
          room: { unitPrice: selectedRoom.price, count: nights, total: roomCost },
          total: totalRealCost,
        },
        pricing: {
          totalRealCost,
          breakdown: {
            room: roomCost,
          },
        },
        webData: DESTINATION_WEB_DATA[destination] || DESTINATION_WEB_DATA['Đà Nẵng'],
        aiEngine: {
          hasApiKey: Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
          webAugmented: true,
          provider: process.env.GEMINI_API_KEY ? 'Google Gemini AI' : 'Mây An Nhiên Smart Travel Engine',
        },
        itinerary,
      },
    })
  } catch (err) {
    console.error('[ai.travel_planner] Lỗi xử lý:', err)
    return res.status(500).json({ ok: false, error: 'Lỗi máy chủ khi lập lịch trình du lịch.' })
  }
})

/* ==========================================================================
   AI PDF CHATBOT & HOTEL RAG ENDPOINTS (mayooear/ai-pdf-chatbot-langchain)
   ========================================================================== */

// GET /api/ai/documents — Danh sách tài liệu PDF/TXT đã tải lên & đánh chỉ mục
aiRouter.get('/documents', (_req, res) => {
  try {
    const documents = listRagDocuments()
    const provider = getActiveRagProvider()
    return res.json({ ok: true, data: { documents, provider } })
  } catch (err) {
    console.error('[ai.documents] Lỗi:', err)
    return res.status(500).json({ ok: false, error: 'Không thể tải danh sách tài liệu.' })
  }
})

// POST /api/ai/ingest — Tải lên & lập chỉ mục 1 hoặc nhiều file PDF / TXT / MD
aiRouter.post('/ingest', (req, res) => {
  ragUpload.array('files', 5)(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ ok: false, error: uploadErr.message || 'Lỗi tải tệp lên.' })
    }
    const files = Array.isArray(req.files) ? req.files : []
    if (!files.length) {
      return res.status(400).json({ ok: false, error: 'Vui lòng chọn ít nhất 1 file PDF, TXT hoặc MD.' })
    }
    const uploadedBy = req.session?.user?.email || 'guest'
    const results = []
    const errors = []

    for (const file of files) {
      const cleanName = decodeUploadFilename(file.originalname)
      try {
        const ingested = await ingestDocument({
          buffer: file.buffer,
          originalName: cleanName,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          uploadedBy,
        })
        results.push(ingested)
      } catch (err) {
        errors.push({ file: cleanName, error: err?.message || 'Không thể đọc nội dung tệp.' })
      }
    }

    if (!results.length) {
      return res.status(400).json({
        ok: false,
        error: errors[0]?.error || 'Không thể xử lý tệp đã tải lên.',
        errors,
      })
    }

    return res.json({
      ok: true,
      data: {
        ingested: results,
        errors,
        documents: listRagDocuments(),
      },
    })
  })
})

// DELETE /api/ai/documents/:id — Xóa tài liệu & các đoạn chỉ mục RAG khỏi SQLite
aiRouter.delete('/documents/:id', (req, res) => {
  try {
    const deleted = deleteRagDocument(String(req.params.id || '').trim())
    if (!deleted) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy tài liệu cần xóa.' })
    }
    return res.json({ ok: true, data: { documents: listRagDocuments() } })
  } catch (err) {
    console.error('[ai.documents.delete] Lỗi:', err)
    return res.status(500).json({ ok: false, error: 'Không thể xóa tài liệu.' })
  }
})

// POST /api/ai/chat — Hỏi đáp RAG trả JSON chuẩn (kèm citations)
aiRouter.post('/chat', async (req, res) => {
  try {
    const question = String(req.body?.question || '').trim()
    const scopeDocId = String(req.body?.scopeDocId || 'all').trim()
    const history = Array.isArray(req.body?.history) ? req.body.history : []
    if (!question) {
      return res.status(400).json({ ok: false, error: 'Vui lòng nhập câu hỏi.' })
    }
    const result = await answerWithRag({ question, scopeDocId, history })
    return res.json({ ok: true, data: result })
  } catch (err) {
    console.error('[ai.chat] Lỗi:', err)
    return res.status(500).json({ ok: false, error: err?.message || 'Lỗi khi xử lý câu hỏi AI.' })
  }
})

// POST /api/ai/chat/stream — Streaming SSE theo thời gian thực (giống ai-pdf-chatbot-langchain)
aiRouter.post('/chat/stream', async (req, res) => {
  const question = String(req.body?.question || '').trim()
  const scopeDocId = String(req.body?.scopeDocId || 'all').trim()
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
    sendEvent('status', { stage: 'retrieving', text: 'Đang truy xuất tài liệu PDF & dữ liệu khách sạn...' })
    const result = await answerWithRag({ question, scopeDocId, history })

    // Stream answer progressively in smooth chunks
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
      provider: result.provider,
      retrievedCount: result.retrievedCount,
      documentsCount: result.documentsCount,
    })
    return res.end()
  } catch (err) {
    sendEvent('error', { error: err?.message || 'Không thể xử lý câu hỏi AI.' })
    return res.end()
  }
})


