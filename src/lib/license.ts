// FileVerse — license key generator

import crypto from 'crypto'

export function generateLicenseKey(prefix = 'FV'): string {
  const segments = [
    crypto.randomBytes(4).toString('hex').toUpperCase(),
    crypto.randomBytes(4).toString('hex').toUpperCase(),
    crypto.randomBytes(4).toString('hex').toUpperCase(),
    crypto.randomBytes(4).toString('hex').toUpperCase(),
  ]
  return `${prefix}-${segments.join('-')}`
}
