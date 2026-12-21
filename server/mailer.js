// server/mailer.js — Dịch vụ gửi Email SMTP (Nodemailer) dùng cấu hình từ Admin Settings / .env
import nodemailer from 'nodemailer'
import { getSmtpSettings, getContactInfo } from './db.js'

function formatVnd(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)} ₫`
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function wrapEmailLayout(title, bodyHtml) {
  const contact = getContactInfo()
  const hotline = (contact?.phones || []).map((p) => p.number).join(' · ') || '1900 1833'
  const address = contact?.address || 'Đường Võ Nguyên Giáp, Biển Mỹ Khê, Quận Sơn Trà, TP. Đà Nẵng'
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#f8fafc;padding:24px;color:#1e293b;">
      <div style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:linear-gradient(135deg,#0f766e,#2ec1ac);padding:20px 24px;color:#ffffff;">
          <h1 style="margin:0;font-size:20px;font-weight:700;">Mây An Nhiên Hotel</h1>
          <p style="margin:4px 0 0;font-size:13px;opacity:0.92;">${escapeHtml(title)}</p>
        </div>
        <div style="padding:24px;font-size:14.5px;line-height:1.65;">
          ${bodyHtml}
        </div>
        <div style="background:#f1f5f9;padding:16px 24px;font-size:12.5px;color:#64748b;border-top:1px solid #e2e8f0;">
          <div><b>Mây An Nhiên Hotel</b> — ${escapeHtml(address)}</div>
          <div style="margin-top:4px;">Hotline 24/7: <b>${escapeHtml(hotline)}</b></div>
        </div>
      </div>
    </div>
  `
}

export function isSmtpConfigured() {
  const cfg = getSmtpSettings()
  return Boolean(cfg.enabled && cfg.host && cfg.user && cfg.pass)
}

function createTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: Number(cfg.port) || 465,
    secure: Boolean(cfg.secure),
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    tls: {
      rejectUnauthorized: process.env.SMTP_REJECT_UNAUTHORIZED === 'true',
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })
}

export async function sendMail({ to, subject, html, text }) {
  const cfg = getSmtpSettings()
  if (!cfg.enabled || !cfg.host || !cfg.user || !cfg.pass) {
    return { sent: false, skipped: true, reason: 'SMTP chưa được bật hoặc chưa đủ cấu hình.' }
  }
  const recipient = String(to || '').trim()
  if (!recipient || !recipient.includes('@')) {
    return { sent: false, skipped: true, reason: 'Email người nhận không hợp lệ.' }
  }
  const fromAddr = cfg.fromEmail || cfg.user
  const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, '')}" <${fromAddr}>` : fromAddr
  const transporter = createTransporter(cfg)
  const info = await transporter.sendMail({
    from: fromHeader,
    to: recipient,
    subject,
    text: text || subject,
    html,
  })
  return { sent: true, messageId: info.messageId }
}

// 1. Gửi mã OTP Quên mật khẩu
export async function sendPasswordResetEmail({ to, name, otp }) {
  const html = wrapEmailLayout('Khôi phục mật khẩu tài khoản', `
    <p>Xin chào <b>${escapeHtml(name || 'Quý khách')}</b>,</p>
    <p>Bạn vừa yêu cầu đặt lại mật khẩu tại <b>Mây An Nhiên Hotel</b>. Mã xác thực (OTP) của bạn là:</p>
    <div style="margin:18px 0;text-align:center;">
      <span style="display:inline-block;padding:12px 28px;font-size:28px;font-weight:800;letter-spacing:6px;background:#f0fdfa;color:#0f766e;border:1px dashed #2ec1ac;border-radius:10px;">
        ${escapeHtml(otp)}
      </span>
    </div>
    <p style="font-size:13px;color:#64748b;">Mã có hiệu lực trong <b>5 phút</b>. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>
  `)
  return sendMail({
    to,
    subject: `[Mây An Nhiên Hotel] Mã xác thực khôi phục mật khẩu: ${otp}`,
    text: `Ma xac thuc khoi phuc mat khau cua ban la: ${otp} (hieu luc 5 phut).`,
    html,
  })
}

// 2. Gửi xác nhận tạo đơn đặt phòng
export async function sendBookingCreatedEmail({ to, booking }) {
  if (!to || !booking) return { sent: false, skipped: true }
  const html = wrapEmailLayout('Xác nhận đơn đặt phòng mới', `
    <p>Xin chào <b>${escapeHtml(booking.traveler?.name || 'Quý khách')}</b>,</p>
    <p>Đơn đặt phòng của bạn tại <b>Mây An Nhiên Hotel</b> đã được tạo thành công:</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;">
      <tr><td style="padding:6px 0;color:#64748b;">Mã đơn:</td><td style="padding:6px 0;font-weight:700;color:#0f766e;">${escapeHtml(booking.code)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Hạng phòng:</td><td style="padding:6px 0;"><b>${escapeHtml(booking.roomName || booking.title)}</b></td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Ngày nhận / trả:</td><td style="padding:6px 0;">${escapeHtml(booking.dates?.depart || '')} → ${escapeHtml(booking.dates?.ret || '')} (${booking.nights || 1} đêm)</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Tổng thanh toán:</td><td style="padding:6px 0;font-weight:700;font-size:16px;color:#0f766e;">${formatVnd(booking.total)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Trạng thái:</td><td style="padding:6px 0;"><b>${escapeHtml(booking.status)}</b></td></tr>
    </table>
    <p>Vui lòng hoàn tất thanh toán qua mã <b>SePay VietQR</b> trong mục <b>Phòng Đã Đặt</b> để nhận phiếu đặt phòng PDF check-in.</p>
  `)
  return sendMail({
    to,
    subject: `[Mây An Nhiên Hotel] Xác nhận đơn đặt phòng ${booking.code}`,
    text: `Don dat phong ${booking.code} (${booking.roomName || booking.title}) tong ${formatVnd(booking.total)} da duoc tao.`,
    html,
  })
}

// 3. Gửi biên nhận thanh toán thành công
export async function sendPaymentConfirmedEmail({ to, booking }) {
  if (!to || !booking) return { sent: false, skipped: true }
  const html = wrapEmailLayout('Thanh toán thành công', `
    <p>Xin chào <b>${escapeHtml(booking.traveler?.name || 'Quý khách')}</b>,</p>
    <p>Chúng tôi đã nhận được thanh toán cho đơn đặt phòng <b>${escapeHtml(booking.code)}</b>.</p>
    <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:14px 16px;margin:14px 0;">
      <div><b>Hạng phòng:</b> ${escapeHtml(booking.roomName || booking.title)}</div>
      <div><b>Số tiền đã thanh toán:</b> <span style="color:#0f766e;font-weight:700;">${formatVnd(booking.total)}</span></div>
      <div><b>Trạng thái:</b> Đã thanh toán</div>
    </div>
    <p>Bạn có thể tải <b>Phiếu đặt phòng (PDF) kèm mã QR check-in</b> ngay tại mục <b>Phòng Đã Đặt</b> trên website.</p>
  `)
  return sendMail({
    to,
    subject: `[Mây An Nhiên Hotel] Đã nhận thanh toán đơn ${booking.code}`,
    text: `Da nhan thanh toan ${formatVnd(booking.total)} cho don dat phong ${booking.code}.`,
    html,
  })
}

// 4. Gửi thông báo hủy đặt phòng & hướng dẫn hoàn tiền
export async function sendBookingCancelledEmail({ to, booking }) {
  if (!to || !booking) return { sent: false, skipped: true }
  const contact = getContactInfo()
  const hotline = (contact?.phones || []).map((p) => p.number).join(' · ') || '1900 1833'
  const fb = (contact?.socials || []).find((s) => /facebook/i.test(s.label || ''))
  const fbText = fb ? `${fb.label}${fb.url && fb.url.startsWith('http') ? ` (${fb.url})` : ''}` : 'Facebook Mây An Nhiên Hotel'
  const html = wrapEmailLayout('Xác nhận hủy đặt phòng', `
    <p>Xin chào <b>${escapeHtml(booking.traveler?.name || 'Quý khách')}</b>,</p>
    <p>Đơn đặt phòng <b>${escapeHtml(booking.code)}</b> (${escapeHtml(booking.roomName || booking.title)}) đã được hủy theo yêu cầu.</p>
    <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:14px 16px;margin:14px 0;color:#92400e;">
      <b>Hướng dẫn hoàn tiền:</b><br/>
      Nếu bạn đã thanh toán cho đơn hàng này, vui lòng liên hệ qua <b>${escapeHtml(fbText)}</b> hoặc <b>Hotline ${escapeHtml(hotline)}</b> kèm mã đơn <b>${escapeHtml(booking.code)}</b> để được hỗ trợ hoàn tiền nhanh nhất.
    </div>
  `)
  return sendMail({
    to,
    subject: `[Mây An Nhiên Hotel] Đã hủy đặt phòng ${booking.code}`,
    text: `Don dat phong ${booking.code} da duoc huy. Vui long lien he Facebook hoac Hotline ${hotline} de duoc hoan tien.`,
    html,
  })
}

// 5. Gửi thông báo tin nhắn liên hệ mới cho Admin + xác nhận cho khách
export async function sendContactMessageEmail({ messageData }) {
  if (!messageData) return { sent: false, skipped: true }
  const cfg = getSmtpSettings()
  const adminTo = cfg.adminEmail || cfg.fromEmail || cfg.user
  const adminHtml = wrapEmailLayout('Tin nhắn liên hệ mới từ khách hàng', `
    <p><b>Họ tên:</b> ${escapeHtml(messageData.name)}</p>
    <p><b>Email:</b> ${escapeHtml(messageData.email)}</p>
    ${messageData.subject ? `<p><b>Tiêu đề:</b> ${escapeHtml(messageData.subject)}</p>` : ''}
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin-top:10px;white-space:pre-line;">
      ${escapeHtml(messageData.message)}
    </div>
  `)
  const guestHtml = wrapEmailLayout('Đã tiếp nhận tin nhắn của bạn', `
    <p>Xin chào <b>${escapeHtml(messageData.name)}</b>,</p>
    <p>Cảm ơn bạn đã liên hệ với <b>Mây An Nhiên Hotel</b>. Bộ phận lễ tân đã tiếp nhận nội dung và sẽ phản hồi trong thời gian sớm nhất.</p>
  `)
  const tasks = []
  if (adminTo) {
    tasks.push(sendMail({
      to: adminTo,
      subject: `[Liên hệ mới] ${messageData.subject || messageData.name}`,
      text: `Khach ${messageData.name} (${messageData.email}): ${messageData.message}`,
      html: adminHtml,
    }).catch(() => ({ sent: false })))
  }
  if (messageData.email) {
    tasks.push(sendMail({
      to: messageData.email,
      subject: '[Mây An Nhiên Hotel] Chúng tôi đã nhận được tin nhắn của bạn',
      text: 'Cam on ban da lien he May An Nhien Hotel. Le tan se phan hoi som nhat.',
      html: guestHtml,
    }).catch(() => ({ sent: false })))
  }
  await Promise.all(tasks)
  return { sent: true }
}

// 6. Gửi email kiểm thử SMTP từ trang Admin
export async function sendTestEmail(to) {
  const cfg = getSmtpSettings()
  if (!cfg.host || !cfg.user || !cfg.pass) {
    throw new Error('Vui lòng điền đủ SMTP Host, Tài khoản và Mật khẩu ứng dụng trước khi kiểm thử.')
  }
  const recipient = String(to || cfg.adminEmail || cfg.user).trim()
  if (!recipient || !recipient.includes('@')) {
    throw new Error('Email người nhận kiểm thử không hợp lệ.')
  }
  const fromAddr = cfg.fromEmail || cfg.user
  const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, '')}" <${fromAddr}>` : fromAddr
  const transporter = createTransporter(cfg)
  await transporter.verify()
  const info = await transporter.sendMail({
    from: fromHeader,
    to: recipient,
    subject: '[Mây An Nhiên Hotel] Kiểm thử kết nối SMTP thành công',
    text: 'Ket noi SMTP thanh cong! He thong May An Nhien Hotel da san sang gui email tu dong.',
    html: wrapEmailLayout('Kiểm thử kết nối SMTP', `
      <p>Chúc mừng! Cấu hình máy chủ SMTP của <b>Mây An Nhiên Hotel</b> đã hoạt động chính xác.</p>
      <p>Hệ thống đã sẵn sàng gửi tự động các email: <b>Quên mật khẩu OTP</b>, <b>Xác nhận đặt phòng</b>, <b>Biên nhận thanh toán</b>, <b>Hủy phòng & hoàn tiền</b> và <b>Thông báo liên hệ</b>.</p>
    `),
  })
  return { sent: true, to: recipient, messageId: info.messageId }
}

// 7. Gửi email xác nhận đã hoàn tiền thành công cho khách hàng
export async function sendRefundConfirmedEmail({ to, booking, reason = '' }) {
  if (!to || !booking) return { sent: false, skipped: true }
  const amount = formatVnd(booking.total)
  const html = wrapEmailLayout('Xác nhận đã hoàn tiền thành công', `
    <p>Xin chào <b>${escapeHtml(booking.traveler?.name || booking.travelerName || 'Quý khách')}</b>,</p>
    <p><b>Mây An Nhiên Hotel</b> xin thông báo khoản hoàn tiền cho đơn đặt phòng đã hủy của bạn đã được xử lý thành công:</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;">
      <tr><td style="padding:7px 0;color:#64748b;">Mã đơn</td><td style="padding:7px 0;font-weight:700;">${escapeHtml(booking.code)}</td></tr>
      <tr><td style="padding:7px 0;color:#64748b;">Hạng phòng</td><td style="padding:7px 0;">${escapeHtml(booking.roomName || booking.title || 'Phòng nghỉ')}</td></tr>
      <tr><td style="padding:7px 0;color:#64748b;">Số tiền đã hoàn</td><td style="padding:7px 0;font-weight:700;color:#059669;">${escapeHtml(amount)}</td></tr>
      ${reason ? `<tr><td style="padding:7px 0;color:#64748b;">Ghi chú</td><td style="padding:7px 0;">${escapeHtml(reason)}</td></tr>` : ''}
    </table>
    <p style="font-size:13.5px;color:#475569;">Tùy ngân hàng thụ hưởng, tiền sẽ hiển thị trong tài khoản của bạn trong vài phút đến 24 giờ làm việc. Cảm ơn bạn đã tin tưởng Mây An Nhiên Hotel!</p>
  `)
  return sendMail({
    to,
    subject: `[Mây An Nhiên Hotel] Đã hoàn tiền đơn ${booking.code}`,
    text: `Don ${booking.code} da duoc hoan tien thanh cong (${amount}).`,
    html,
  })
}
