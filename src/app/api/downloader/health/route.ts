import { NextResponse } from 'next/server'

/**
 * Server-side health check for the downloader socket.io service (port 3003).
 *
 * The client-side socket.io connection goes through the Caddy gateway
 * (`?XTransformPort=3003`), which on some cloud-platform deployments may
 * block WebSocket upgrades or time out long-polling requests — making the
 * badge show "Offline" even though the service is actually running.
 *
 * This endpoint checks the service directly from the Next.js server
 * (localhost:3003, no gateway involved) and returns the result. The client
 * can use this as a fallback: if the socket fails but this endpoint says
 * the service is up, the user knows it's a gateway/network issue, not a
 * down service.
 */
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const start = Date.now()
  try {
    // Hit the socket.io Engine.IO polling handshake endpoint. A healthy
    // socket.io server responds with `0{"sid":...}` (the Engine.IO open
    // packet). We don't need to complete the handshake — just verify the
    // service is listening and responds.
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const res = await fetch('http://localhost:3003/?EIO=4&transport=polling', {
      signal: controller.signal,
      headers: { Accept: 'text/plain' },
    })
    clearTimeout(timer)

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          reachable: true,
          status: res.status,
          elapsed: Date.now() - start,
          message: `Downloader responded with HTTP ${res.status}`,
        },
        { status: 502 },
      )
    }

    const text = await res.text()
    // Engine.IO open packet starts with '0' followed by JSON.
    const isOpenPacket = text.startsWith('0{')
    return NextResponse.json({
      ok: true,
      reachable: true,
      elapsed: Date.now() - start,
      socketIo: isOpenPacket,
      message: isOpenPacket
        ? 'Downloader service is healthy'
        : 'Downloader reachable but unexpected response',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    const isAbort = message.includes('abort') || message.includes('timeout')
    return NextResponse.json(
      {
        ok: false,
        reachable: false,
        elapsed: Date.now() - start,
        message: isAbort
          ? 'Downloader service timed out (may be starting up)'
          : `Downloader service unreachable: ${message}`,
      },
      { status: 503 },
    )
  }
}
