// FileVerse — explains the most common DATABASE_URL mistakes.
// Returned text is public (it is shown by /api/health), so it must never
// contain any part of the connection string.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0'])

export function isLocalDatabaseUrl(url: string | undefined): boolean {
  if (!url) return false
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname)
  } catch {
    return false
  }
}

export function describeDatabaseConfigProblem(
  url: string | undefined,
  isHosted: boolean,
): string | null {
  if (!url) return 'DATABASE_URL is not set.'
  if (!/^postgres(ql)?:\/\//.test(url)) return 'DATABASE_URL must start with postgresql://'
  try {
    new URL(url)
  } catch {
    return 'DATABASE_URL is not a valid URL. Special characters in the password must be URL-encoded.'
  }
  if (isHosted && isLocalDatabaseUrl(url)) {
    return 'DATABASE_URL points at localhost, which does not exist on the hosting platform. Set it to your hosted PostgreSQL database.'
  }
  return null
}
