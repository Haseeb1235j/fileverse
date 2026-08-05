// FileVerse — environment validator (warns about leaked secrets in frontend env)

const DANGEROUS_KEYS = [
  'STRIPE_SECRET',
  'STRIPE_WEBHOOK_SECRET',
  'SERVICE_ROLE',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SECRET_KEY',
  'PRIVATE_KEY',
  'sb_secret',
  'sk_live',
  'sk_test',
  'whsec',
]

export interface EnvCheck {
  name: string
  present: boolean
  safe: boolean
  preview: string
}

export function checkEnvSafety(env: Record<string, string | undefined>): {
  checks: EnvCheck[]
  hasDangerousKey: boolean
} {
  const checks: EnvCheck[] = []
  let hasDangerousKey = false
  for (const [k, v] of Object.entries(env)) {
    if (!v) continue
    const isDangerous = DANGEROUS_KEYS.some((d) => k.toUpperCase().includes(d.toUpperCase()) || v.includes(d))
    if (isDangerous) hasDangerousKey = true
    checks.push({
      name: k,
      present: true,
      safe: !isDangerous,
      preview: v.length > 8 ? `${v.slice(0, 4)}…${v.slice(-2)}` : '****',
    })
  }
  return { checks, hasDangerousKey }
}

export function isDemoMode(): boolean {
  // In this Next.js adaptation we always operate in demo/local mode
  // (no real Stripe/Supabase keys configured). The app still persists to
  // SQLite via Prisma so data is real locally.
  return true
}
