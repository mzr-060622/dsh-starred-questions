/** Host half of the starred-questions bundle: durable storage plus an authenticated loopback API. */
import { createHash } from 'node:crypto'

/** Cordis plugin name. */
export const name = 'starred-questions'

/** The bundle needs the HTTP carrier and DSH's durable storage domain. */
export const inject = ['webServer', 'storageDomain']

/** The single endpoint the browser half uses. It is scoped to one authenticated DSH peer. */
const API_PATH = '/dsh-starred-questions/bookmarks'

const MAX_BODY_BYTES = 32 * 1024
const MARKERS = new Set(['important', 'question', 'urgent', 'resolved', 'later'])
const JSON_HEADERS = Object.freeze({
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
})

function nonEmptyString(value, max) {
  return typeof value === 'string' && value.length > 0 && value.length <= max && value.trim() !== ''
    ? value
    : undefined
}

function safeInteger(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

function optionalTime(value) {
  if (value === null || value === undefined) return null
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

/**
 * Validate one record at the durable boundary. Returning the canonical object
 * keeps stored records plain and prevents unknown client fields from entering
 * the storage domain.
 * @param {unknown} value - A stored or incoming record.
 * @returns {object | undefined} The validated record, or undefined.
 */
function parseBookmark(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const sessionId = nonEmptyString(value.sessionId, 200)
  const messageId = nonEmptyString(value.messageId, 200)
  const marker = typeof value.marker === 'string' && MARKERS.has(value.marker) ? value.marker : undefined
  const excerpt = typeof value.excerpt === 'string' && value.excerpt.length <= 400 ? value.excerpt : undefined
  const seq = safeInteger(value.seq)
  const turn = value.turn === null || value.turn === undefined ? null : safeInteger(value.turn)
  const time = optionalTime(value.time)
  const nodeKey = value.nodeKey === undefined
    ? ''
    : (typeof value.nodeKey === 'string' && value.nodeKey.length <= 300 ? value.nodeKey : undefined)
  const createdAt = optionalTime(value.createdAt)
  const updatedAt = optionalTime(value.updatedAt)
  if (
    sessionId === undefined || messageId === undefined || marker === undefined || excerpt === undefined
    || seq === undefined || turn === undefined || time === undefined || nodeKey === undefined
    || createdAt === undefined || createdAt === null || updatedAt === undefined || updatedAt === null
  ) return undefined
  return { sessionId, messageId, marker, excerpt, seq, turn, time, nodeKey, createdAt, updatedAt }
}

/**
 * Validate the browser's write payload, which carries no timestamps.
 * @param {unknown} value - JSON body of a PUT request.
 * @returns {object | undefined} The normalized write record, or undefined.
 */
function parseClientRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const sessionId = nonEmptyString(value.sessionId, 200)
  const messageId = nonEmptyString(value.messageId, 200)
  const marker = typeof value.marker === 'string' && MARKERS.has(value.marker) ? value.marker : undefined
  const excerpt = typeof value.excerpt === 'string' && value.excerpt.length <= 400 ? value.excerpt : undefined
  const seq = safeInteger(value.seq)
  const turn = value.turn === null || value.turn === undefined ? null : safeInteger(value.turn)
  const time = optionalTime(value.time)
  const nodeKey = value.nodeKey === undefined
    ? ''
    : (typeof value.nodeKey === 'string' && value.nodeKey.length <= 300 ? value.nodeKey : undefined)
  if (
    sessionId === undefined || messageId === undefined || marker === undefined || excerpt === undefined
    || seq === undefined || turn === undefined || time === undefined || nodeKey === undefined
  ) return undefined
  return { sessionId, messageId, marker, excerpt, seq, turn, time, nodeKey }
}

/**
 * A deterministic, path-safe record key for one exactly identified question.
 * @param {string} sessionId - Session identity.
 * @param {string} messageId - Durable user-message identity.
 * @returns {string} Base64url SHA-256 digest.
 */
export function recordKey(sessionId, messageId) {
  return createHash('sha256')
    .update(sessionId, 'utf8')
    .update('\u0000', 'utf8')
    .update(messageId, 'utf8')
    .digest('base64url')
}

/**
 * Domain declaration shared by the plugin and its tests. The storage domain
 * accepts a Zod-style schema, but record validation only needs `parse`.
 */
export const storageDomainSpec = {
  name: 'starred_questions',
  version: 1,
  tables: {
    bookmarks: {
      valueSchema: {
        parse(value) {
          const record = parseBookmark(value)
          if (record === undefined) throw new Error('invalid starred-question record')
          return record
        },
      },
    },
  },
}

function respond(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  })
}

function sorted(records) {
  return [...records].sort((left, right) => (
    left.seq - right.seq
    || left.messageId.localeCompare(right.messageId)
  ))
}

function logFailure(logger, error) {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error)
  logger?.error?.(`starred-questions: request failed: ${detail}`)
}

/**
 * Node HTTP handlers own method support themselves. Read a bounded body while
 * draining the rest, so an over-limit request still receives its 413 response
 * instead of resetting the connection.
 * @param {import('node:http').IncomingMessage} req - Incoming request.
 * @returns {Promise<Buffer>} Request body bytes.
 */
async function readRequestBody(req) {
  const chunks = []
  let size = 0
  let tooLarge = false
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.length
    if (size > MAX_BODY_BYTES) {
      tooLarge = true
      continue
    }
    chunks.push(bytes)
  }
  if (tooLarge) {
    const error = new Error('starred-questions request body is too large')
    error.code = 'PAYLOAD_TOO_LARGE'
    throw error
  }
  return Buffer.concat(chunks)
}

/**
 * Adapt the Fetch-style bookmarks handler to a Web router handler. A resource
 * route cannot be used here: DSH's Web resource responder accepts only GET and
 * HEAD, and a browser PUT would receive 405 before reaching the API.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 * @param {(request: Request) => Promise<Response>} handler - Fetch-style handler.
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>} Node route handler.
 */
export function createBookmarksRouteHandler(ctx, handler) {
  return async function handleRoute(req, res) {
    const method = (req.method ?? 'GET').toUpperCase()
    let body
    if (method !== 'GET' && method !== 'HEAD') {
      try {
        body = await readRequestBody(req)
      } catch (error) {
        if (error && error.code === 'PAYLOAD_TOO_LARGE') {
          res.writeHead(413, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify({ error: 'payload-too-large' }))
          return
        }
        logFailure(ctx.logger, error)
        res.writeHead(400, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify({ error: 'invalid-request-body' }))
        return
      }
    }

    const serverOrigin = new URL(ctx.webServer.getOrigin())
    const requestUrl = new URL(req.url ?? '/', serverOrigin)
    const host = typeof req.headers.host === 'string' && req.headers.host !== ''
      ? req.headers.host
      : serverOrigin.host
    requestUrl.host = host

    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
      if (name === 'host' || value === undefined) continue
      if (Array.isArray(value)) for (const item of value) headers.append(name, item)
      else headers.append(name, value)
    }

    const init = { method, headers }
    if (body !== undefined) init.body = body

    let response
    try {
      response = await handler(new Request(requestUrl, init))
    } catch (error) {
      logFailure(ctx.logger, error)
      res.writeHead(500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ error: 'internal' }))
      return
    }

    const responseHeaders = {}
    for (const [name, value] of response.headers) responseHeaders[name] = value
    res.writeHead(response.status, responseHeaders)
    if (method === 'HEAD') {
      res.end()
      return
    }
    res.end(Buffer.from(await response.arrayBuffer()))
  }
}

/**
 * Build the HTTP resource that reads and mutates one domain table. The route
 * owner supplies the authenticated peer boundary; this handler only validates
 * methods, identifiers, and JSON.
 * @param {{ entries(): IterableIterator<[string, object]>, get(key: string): object | undefined, put(key: string, value: object): Promise<void>, delete(key: string): Promise<boolean> }} table - Bookmark table.
 * @param {{ error?: (message: string) => void } | undefined} logger - Host logger, when available.
 * @returns {(request: Request) => Promise<Response>} The resource handler.
 */
export function createBookmarksHandler(table, logger) {
  return async function handle(request) {
    try {
      const method = request.method.toUpperCase()
      const url = new URL(request.url)
      const origin = request.headers.get('origin')
      if (origin !== null) {
        let originHost
        try {
          originHost = new URL(origin).host
        } catch {
          return respond({ error: 'cross-origin' }, 403)
        }
        if (originHost !== (request.headers.get('host') ?? url.host)) {
          return respond({ error: 'cross-origin' }, 403)
        }
      }

      if (method === 'GET') {
        const sessionId = nonEmptyString(url.searchParams.get('sessionId'), 200)
        if (sessionId === undefined) return respond({ error: 'invalid-session' }, 400)
        const records = []
        for (const [, value] of table.entries()) {
          const record = parseBookmark(value)
          if (record !== undefined && record.sessionId === sessionId) records.push(record)
        }
        return respond({ bookmarks: sorted(records) })
      }

      if (method === 'PUT') {
        const declared = Number(request.headers.get('content-length'))
        if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
          return respond({ error: 'payload-too-large' }, 413)
        }
        const mediaType = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
        if (mediaType !== 'application/json') return respond({ error: 'unsupported-media-type' }, 415)
        const raw = await request.text()
        if (raw.length > MAX_BODY_BYTES) return respond({ error: 'payload-too-large' }, 413)
        let body
        try {
          body = JSON.parse(raw)
        } catch {
          return respond({ error: 'invalid-json' }, 400)
        }
        const incoming = parseClientRecord(body)
        if (incoming === undefined) return respond({ error: 'invalid-bookmark' }, 400)
        const key = recordKey(incoming.sessionId, incoming.messageId)
        const existing = table.get(key)
        const now = Date.now()
        const record = {
          ...incoming,
          createdAt: existing && typeof existing.createdAt === 'number' ? existing.createdAt : now,
          updatedAt: now,
        }
        await table.put(key, record)
        return respond({ bookmark: record })
      }

      if (method === 'DELETE') {
        const sessionId = nonEmptyString(url.searchParams.get('sessionId'), 200)
        const messageId = nonEmptyString(url.searchParams.get('messageId'), 200)
        if (sessionId === undefined || messageId === undefined) return respond({ error: 'invalid-bookmark-id' }, 400)
        const deleted = await table.delete(recordKey(sessionId, messageId))
        return respond({ ok: true, deleted })
      }

      return respond({ error: 'method-not-allowed' }, 405, { allow: 'GET, PUT, DELETE' })
    } catch (error) {
      logFailure(logger, error)
      return respond({ error: 'internal' }, 500)
    }
  }
}

/**
 * Open the durable domain and mount the authenticated browser endpoint. The
 * route is an exact path, outside `/api`, so this bundle cannot shadow DSH's
 * Remote transport while still using the normal Web carrier admission.
 * @param {import('@deepseek-ai/cordis').Context} ctx - Host plugin context.
 * @returns {Promise<void>} Resolution after the domain and route are active.
 */
export async function apply(ctx) {
  const domain = await ctx.storageDomain.open(storageDomainSpec)
  ctx.effect(() => () => domain.close(), 'starred-questions: storage domain')
  const table = domain.table('bookmarks')
  const handler = createBookmarksHandler(table, ctx.logger)
  const routeHandler = createBookmarksRouteHandler(ctx, handler)
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: API_PATH,
      auth: 'required',
      handler: routeHandler,
    }),
    'starred-questions: bookmarks route',
  )
}
