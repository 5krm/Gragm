'use client'

/**
 * Safe fetch + JSON parse helper.
 *
 * Next.js route handlers return plain-text "Internal Server Error" (HTTP 500)
 * when a route module fails to load (e.g. a missing shared chunk in the
 * standalone build) or when an unhandled exception escapes the handler.
 * Calling `res.json()` on such a response throws a cryptic
 * `Unexpected token 'I', "Internal S"... is not valid JSON` SyntaxError that
 * hides the real problem.
 *
 * This helper:
 *   1. Performs the fetch.
 *   2. Reads the body as text.
 *   3. Only attempts JSON.parse when the content-type is JSON-ish OR the body
 *      starts with `{`/`[`.
 *   4. Returns a structured result with `ok`, `status`, `data`, and `error`.
 *
 * It NEVER throws on a non-JSON response — callers get a clear error message.
 */
export interface SafeFetchResult<T = unknown> {
  ok: boolean
  status: number
  /** Parsed JSON body (if available), otherwise null. */
  data: T | null
  /** Raw text body (always available). */
  text: string
  /** Human-friendly error message when !ok or non-JSON. */
  error: string | null
  /** Response headers (lowercased keys). */
  headers: Record<string, string>
}

function looksLikeJson(text: string, contentType: string): boolean {
  if (contentType.includes('json')) return true
  const trimmed = text.trimStart()
  return trimmed.startsWith('{') || trimmed.startsWith('[')
}

/**
 * Fetch a URL and safely parse the response as JSON.
 *
 * @example
 * const r = await safeFetchJson<MyData>('/api/manga/parse', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify({ url }),
 * })
 * if (!r.ok) {
 *   setError(r.error)            // "Network error", "HTTP 500", etc.
 *   return
 * }
 * const info = r.data           // typed as MyData
 */
export async function safeFetchJson<T = unknown>(
  input: string | URL,
  init?: RequestInit,
): Promise<SafeFetchResult<T>> {
  let res: Response
  try {
    res = await fetch(input, init)
  } catch (e: any) {
    return {
      ok: false,
      status: 0,
      data: null,
      text: '',
      error: e?.message ? `Network error: ${e.message}` : 'Network error',
      headers: {},
    }
  }

  const contentType = res.headers.get('content-type') || ''
  const rawText = await res.text().catch(() => '')

  const headers: Record<string, string> = {}
  res.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v
  })

  // Try to parse JSON
  let data: T | null = null
  let parseError: string | null = null
  if (rawText && looksLikeJson(rawText, contentType)) {
    try {
      data = JSON.parse(rawText) as T
    } catch (e: any) {
      parseError = e?.message || 'Invalid JSON'
    }
  } else if (!rawText) {
    // Empty body — that's fine, data stays null
  } else {
    parseError = 'Response was not JSON'
  }

  if (!res.ok) {
    // Prefer a structured error from the JSON body; fall back to a clear
    // status-based message.
    const bodyError =
      data && typeof data === 'object' && 'error' in data
        ? String((data as any).error)
        : null
    const error =
      bodyError ||
      (parseError
        ? `HTTP ${res.status}: ${parseError === 'Response was not JSON' ? rawText.slice(0, 200) || 'Internal Server Error' : parseError}`
        : `HTTP ${res.status}`)
    return { ok: false, status: res.status, data, text: rawText, error, headers }
  }

  if (parseError && !rawText) {
    // 2xx with empty body — acceptable
    return { ok: true, status: res.status, data: null, text: '', error: null, headers }
  }

  if (parseError) {
    // 2xx but body wasn't valid JSON — surface a clear error
    return {
      ok: false,
      status: res.status,
      data: null,
      text: rawText,
      error: `Unexpected response format: ${parseError}`,
      headers,
    }
  }

  return { ok: true, status: res.status, data, text: rawText, error: null, headers }
}
