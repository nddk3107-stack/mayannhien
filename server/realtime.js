import { WebSocketServer, WebSocket } from 'ws'
import { EventEmitter } from 'node:events'
import os from 'node:os'
import { db, findSessionUser, createNotification } from './db.js'
import { SESSION_COOKIE, requireAdmin } from './auth.js'

class RealtimeEventBus extends EventEmitter {
  constructor() {
    super()
    this.setMaxListeners(200)
  }

  publish(event, data, channel = 'all') {
    const payload = {
      event,
      timestamp: Date.now(),
      data,
    }
    this.emit('message', { channel, payload })
    return payload
  }
}

export const realtimeBus = new RealtimeEventBus()

export function broadcast(event, data, channel = 'all') {
  return realtimeBus.publish(event, data, channel)
}

export function broadcastDashboardUpdate(reason = 'updated') {
  realtimeBus.publish('dashboard:update', { reason, timestamp: Date.now() }, 'admin')
  realtimeBus.publish('dashboard:update', { reason, timestamp: Date.now() }, 'bookings')
  realtimeBus.publish('dashboard:update', { reason, timestamp: Date.now() }, 'all')
}

export function broadcastBookingCreated(booking) {
  realtimeBus.publish('booking:created', { booking }, 'bookings')
  if (booking.userId) {
    realtimeBus.publish('booking:created', { booking }, `user:${booking.userId}`)
  }
  broadcastDashboardUpdate('booking:created')
}

export function broadcastBookingUpdated(booking) {
  realtimeBus.publish('booking:updated', { booking }, 'bookings')
  if (booking.userId) {
    realtimeBus.publish('booking:updated', { booking }, `user:${booking.userId}`)
  }
  broadcastDashboardUpdate('booking:updated')
}

export function broadcastBookingCancelled(code, userId) {
  realtimeBus.publish('booking:cancelled', { code, status: 'Đã hủy', userId }, 'bookings')
  if (userId) {
    realtimeBus.publish('booking:cancelled', { code, status: 'Đã hủy' }, `user:${userId}`)
  }
  broadcastDashboardUpdate('booking:cancelled')
}

export function broadcastPaymentReceived(paymentData) {
  realtimeBus.publish('payment:received', paymentData, 'bookings')
  broadcastDashboardUpdate('payment:received')
}

export function broadcastCatalogUpdated(kind, action, item) {
  realtimeBus.publish('catalog:updated', { kind, action, item }, 'catalog')
  broadcastDashboardUpdate('catalog:updated')
}

export function broadcastInventoryChanged(kind, id, details) {
  realtimeBus.publish('inventory:changed', { kind, id, details }, 'inventory')
}

export function pushNotification(userId, { title, message, type = 'system', link = '' }) {
  if (!userId) return null
  try {
    const notification = createNotification({ userId, title, message, type, link })
    if (notification) {
      realtimeBus.publish('notification:new', { notification }, `user:${userId}`)
    }
    return notification
  } catch (err) {
    console.error('[realtime] pushNotification failed:', err.message)
    return null
  }
}

function parseCookies(cookieHeader = '') {
  const cookies = {}
  if (!cookieHeader) return cookies
  const pairs = cookieHeader.split(';')
  for (const pair of pairs) {
    const idx = pair.indexOf('=')
    if (idx < 0) continue
    const key = pair.slice(0, idx).trim()
    const val = pair.slice(idx + 1).trim()
    try {
      cookies[key] = decodeURIComponent(val)
    } catch {
      cookies[key] = val
    }
  }
  return cookies
}

function getLiveTelemetry(wsClientsCount = 0) {
  const mem = process.memoryUsage()
  const cpus = os.cpus()
  const load = os.loadavg()

  let totalBookings = 0
  let realRevenue = 0
  let activeUsers = 0
  let confirmedBookings = 0
  let cancelledBookings = 0

  try {
    const bStats = db.prepare(`
      SELECT 
        COUNT(*) as total,
        COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status IN ('Đã xác nhận', 'Đã thanh toán', 'checked_in', 'Hoàn tất') AND legacy = 0 THEN total ELSE 0 END), 0) as revenue,
        SUM(CASE WHEN status IN ('Đã xác nhận', 'Đã thanh toán', 'checked_in', 'Hoàn tất') THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'Đã hủy' THEN 1 ELSE 0 END) as cancelled
      FROM bookings
    `).get()

    if (bStats) {
      totalBookings = bStats.total || 0
      realRevenue = bStats.revenue || 0
      confirmedBookings = bStats.confirmed || 0
      cancelledBookings = bStats.cancelled || 0
    }

    const uStats = db.prepare('SELECT COUNT(*) as count FROM users WHERE is_active = 1').get()
    if (uStats) activeUsers = uStats.count || 0
  } catch {
    // Fail-safe nếu SQLite đang bận
  }

  return {
    os: {
      uptime: Math.round(os.uptime()),
      loadAvg: [Number(load[0].toFixed(2)), Number(load[1].toFixed(2)), Number(load[2].toFixed(2))],
      freeMemMb: Math.round(os.freemem() / 1024 / 1024),
      totalMemMb: Math.round(os.totalmem() / 1024 / 1024),
      cpuCores: cpus.length,
    },
    process: {
      uptime: Math.round(process.uptime()),
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
      heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 100) / 100,
      rssMb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
    },
    realtime: {
      wsClients: wsClientsCount,
    },
    database: {
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      realRevenue,
      activeUsers,
    },
  }
}

export function initRealtimeServer(httpServer, expressApp) {
  const wss = new WebSocketServer({ noServer: true })
  const sseClients = new Set()

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`)
    if (url.pathname === '/api/realtime/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request)
      })
    }
  })

  function canAccessChannel(role, userId, channel) {
    const ch = String(channel || '')
    if (ch === 'all' || ch === 'catalog' || ch === 'inventory') return true
    if (ch === 'bookings') return role === 'admin' || role === 'staff'
    if (ch === 'admin' || ch === 'telemetry') return role === 'admin'
    if (ch.startsWith('user:')) return Boolean(userId) && ch === `user:${userId}`
    return false
  }

  wss.on('connection', (ws, req) => {
    ws.isAlive = true
    ws.channels = new Set(['all', 'catalog'])
    ws.userId = null
    ws.role = null

    const cookies = parseCookies(req.headers.cookie)
    const sessionToken = cookies[SESSION_COOKIE]
    if (sessionToken) {
      try {
        const user = findSessionUser(sessionToken)
        if (user && Number(user.is_active) === 1) {
          ws.userId = user.id
          ws.role = user.role
          ws.channels.add(`user:${user.id}`)
          if (user.role === 'admin' || user.role === 'staff') {
            ws.channels.add('bookings')
          }
          if (user.role === 'admin') {
            ws.channels.add('telemetry')
            ws.channels.add('admin')
          }
        }
      } catch {}
    }

    ws.on('pong', () => {
      ws.isAlive = true
    })

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString())
        const action = msg.action

        if (action === 'ping') {
          ws.send(JSON.stringify({
            event: 'pong',
            timestamp: Date.now(),
            data: { clientTimestamp: msg.clientTimestamp || null },
          }))
          return
        }

        if (action === 'subscribe') {
          const channels = Array.isArray(msg.channels) ? msg.channels : [msg.channel].filter(Boolean)
          for (const ch of channels) {
            const name = String(ch)
            if (canAccessChannel(ws.role, ws.userId, name)) {
              ws.channels.add(name)
            }
          }
          ws.send(JSON.stringify({
            event: 'subscribed',
            timestamp: Date.now(),
            data: { channels: Array.from(ws.channels) },
          }))
          return
        }

        if (action === 'unsubscribe') {
          const channels = Array.isArray(msg.channels) ? msg.channels : [msg.channel].filter(Boolean)
          for (const ch of channels) {
            ws.channels.delete(String(ch))
          }
          ws.send(JSON.stringify({
            event: 'unsubscribed',
            timestamp: Date.now(),
            data: { channels: Array.from(ws.channels) },
          }))
          return
        }

        if (action === 'get_telemetry') {
          if (ws.role !== 'admin') {
            ws.send(JSON.stringify({
              event: 'error',
              timestamp: Date.now(),
              data: { error: 'Không có quyền truy cập telemetry.' },
            }))
            return
          }
          const data = getLiveTelemetry(wss.clients.size)
          ws.send(JSON.stringify({
            event: 'telemetry:metrics',
            timestamp: Date.now(),
            data,
          }))
        }
      } catch {
        ws.send(JSON.stringify({
          event: 'error',
          timestamp: Date.now(),
          data: { error: 'Invalid JSON message' },
        }))
      }
    })

    ws.send(JSON.stringify({
      event: 'connection:ready',
      timestamp: Date.now(),
      data: {
        status: 'connected',
        channels: Array.from(ws.channels),
        userId: ws.userId || null,
      },
    }))
  })

  // Heartbeat ping interval: 20 seconds
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        return ws.terminate()
      }
      ws.isAlive = false
      ws.ping()
    })
  }, 20000)

  // Live Telemetry broadcast interval: 4 seconds (khi có subscriber)
  const telemetryInterval = setInterval(() => {
    let hasTelemetrySubscribers = false
    wss.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN && ws.channels.has('telemetry')) {
        hasTelemetrySubscribers = true
      }
    })

    let hasSseTelemetry = false
    sseClients.forEach((client) => {
      if (client.channels.has('telemetry')) hasSseTelemetry = true
    })

    if (!hasTelemetrySubscribers && !hasSseTelemetry) return

    const telemetry = getLiveTelemetry(wss.clients.size)
    const payload = {
      event: 'telemetry:metrics',
      timestamp: Date.now(),
      data: telemetry,
    }
    const raw = JSON.stringify(payload)

    wss.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN && ws.channels.has('telemetry')) {
        ws.send(raw)
      }
    })

    sseClients.forEach((client) => {
      if (client.channels.has('telemetry')) {
        client.res.write(`event: telemetry:metrics\ndata: ${raw}\n\n`)
      }
    })
  }, 4000)

  realtimeBus.on('message', ({ channel, payload }) => {
    const raw = JSON.stringify(payload)

    wss.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        if (channel === 'all' || ws.channels.has(channel)) {
          ws.send(raw)
        }
      }
    })

    sseClients.forEach((client) => {
      if (channel === 'all' || client.channels.has(channel)) {
        client.res.write(`event: ${payload.event}\ndata: ${raw}\n\n`)
      }
    })
  })

  if (expressApp) {
    expressApp.get('/api/realtime/sse', (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache, no-transform')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')
      res.flushHeaders?.()

      const channels = new Set(['all', 'catalog'])
      const cookies = parseCookies(req.headers.cookie)
      const sessionToken = cookies[SESSION_COOKIE]
      if (sessionToken) {
        try {
          const user = findSessionUser(sessionToken)
          if (user && Number(user.is_active) === 1) {
            channels.add(`user:${user.id}`)
            if (user.role === 'admin' || user.role === 'staff') {
              channels.add('bookings')
            }
            if (user.role === 'admin') {
              channels.add('admin')
              channels.add('telemetry')
            }
          }
        } catch {}
      }

      const client = { res, channels }
      const ssePing = setInterval(() => {
        res.write(': keepalive\n\n')
      }, 15000)

      sseClients.add(client)

      res.write(`event: connection:ready\ndata: ${JSON.stringify({
        event: 'connection:ready',
        timestamp: Date.now(),
        data: { status: 'connected', transport: 'sse', channels: Array.from(channels) },
      })}\n\n`)

      req.on('close', () => {
        clearInterval(ssePing)
        sseClients.delete(client)
      })
    })

    expressApp.get('/api/realtime/telemetry', requireAdmin, (_req, res) => {
      res.json({
        ok: true,
        data: getLiveTelemetry(wss.clients.size),
        timestamp: Date.now(),
      })
    })
  }

  return {
    wss,
    close: () => {
      clearInterval(heartbeatInterval)
      clearInterval(telemetryInterval)
      wss.close()
    },
  }
}
