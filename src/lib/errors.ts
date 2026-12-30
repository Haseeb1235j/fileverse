// FileVerse — friendly error helpers

export class FriendlyError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

// Prisma error codes for "the database could not be reached or logged in to".
const DB_CONNECTION_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1010', 'P1011', 'P1017'])

function isPrismaError(err: Error): boolean {
  return err.name.startsWith('PrismaClient') || err.message.includes('prisma.')
}

export function isDatabaseUnavailable(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  const code = (err as { code?: string }).code ?? (err as { errorCode?: string }).errorCode
  return err.name === 'PrismaClientInitializationError' || (!!code && DB_CONNECTION_CODES.has(code))
}

export function toFriendlyError(err: unknown): FriendlyError {
  if (err instanceof FriendlyError) return err
  if (err instanceof Error) {
    const msg = err.message || ''
    if (msg.includes('UNAUTHORIZED')) return new FriendlyError('UNAUTHORIZED', 'Please sign in to continue.', 401)
    if (msg.includes('FORBIDDEN')) return new FriendlyError('FORBIDDEN', 'You do not have permission to do this.', 403)
    if (msg.includes('SELLER_REQUIRED')) return new FriendlyError('SELLER_REQUIRED', 'Seller profile required. Become a seller first.', 403)
    if (msg.includes('Unique constraint')) return new FriendlyError('DUPLICATE', 'This value is already taken.', 409)
    if (isDatabaseUnavailable(err)) {
      return new FriendlyError('DATABASE_UNAVAILABLE', 'FileVerse cannot reach its database right now. Please try again shortly.', 503)
    }
    // Prisma messages contain query details and host names: log them, never return them.
    if (isPrismaError(err)) return new FriendlyError('DATABASE_ERROR', 'Something went wrong while loading data.', 500)
    return new FriendlyError('UNKNOWN', msg || 'Something went wrong.', 500)
  }
  return new FriendlyError('UNKNOWN', 'Something went wrong.', 500)
}

export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status })
}

export function errorResponse(err: unknown) {
  const e = toFriendlyError(err)
  // Unexpected failures must show up in the server logs, not only in the UI.
  if (e.status >= 500) console.error(`[api] ${e.code}`, err)
  return Response.json({ error: e.message, code: e.code }, { status: e.status })
}
