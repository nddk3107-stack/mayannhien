// src/realtime/RealtimeContext.jsx
// React Context và Hook cung cấp kết nối Real-Time cho toàn bộ ứng dụng.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { RealtimeClient } from './realtimeClient.js'

const RealtimeContext = createContext(null)

export function RealtimeProvider({ children }) {
  const [status, setStatus] = useState('connecting')
  const [transport, setTransport] = useState(null)
  const [lastTelemetry, setLastTelemetry] = useState(null)

  const client = useMemo(() => new RealtimeClient(), [])

  useEffect(() => {
    const unsubStatus = client.on('status', ({ status: nextStatus, transport: nextTransport }) => {
      setStatus(nextStatus)
      setTransport(nextTransport)
    })

    const unsubTelemetry = client.on('telemetry:metrics', (data) => {
      setLastTelemetry(data)
    })

    client.connect()

    return () => {
      unsubStatus()
      unsubTelemetry()
      client.disconnect()
    }
  }, [client])

  const subscribe = useCallback((event, handler) => client.on(event, handler), [client])
  const sendAction = useCallback((action, data) => client.sendAction(action, data), [client])

  const contextValue = useMemo(
    () => ({
      client,
      status,
      transport,
      lastTelemetry,
      subscribe,
      sendAction,
    }),
    [client, status, transport, lastTelemetry, subscribe, sendAction],
  )

  return <RealtimeContext.Provider value={contextValue}>{children}</RealtimeContext.Provider>
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext)
  if (!ctx) {
    throw new Error('useRealtime phải được dùng bên trong <RealtimeProvider>')
  }
  return ctx
}
