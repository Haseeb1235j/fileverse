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

export function toFriendlyError(err: unknown): FriendlyError {
  if (err instanceof FriendlyError) return err
  if (err instanceof Error) {
    const msg = err.message || ''
    if (msg.includes('UNAUTHORIZED')) return new FriendlyError('UNAUTHORIZED', 'Please sign in to continue.', 401)
    if (msg.includes('FORBIDDEN')) return new FriendlyError('FORBIDDEN', 'You do not have permission to do this.', 403)
    if (msg.includes('SELLER_REQUIRED')) return new FriendlyError('SELLER_REQUIRED', 'Seller profile required. Become a seller first.', 403)
    if (msg.includes('Unique constraint')) return new FriendlyError('DUPLICATE', 'This value is already taken.', 409)
    return new FriendlyError('UNKNOWN', msg || 'Something went wrong.', 500)
  }
  return new FriendlyError('UNKNOWN', 'Something went wrong.', 500)
}

export function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status })
}

export function errorResponse(err: unknown) {
  const e = toFriendlyError(err)
  return Response.json({ error: e.message, code: e.code }, { status: e.status })
}
