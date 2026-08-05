'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { getRedirectForRole } from '@/lib/authService'
import { FileVerseMark } from '@/components/fileverse/FileVerseLogo'
import { Mail, Lock, ArrowRight, AlertCircle, KeyRound, CheckCircle2, Eye, EyeOff } from 'lucide-react'

const DEMO_EMAILS = [
  { label: 'Buyer', email: 'buyer@fileverse.demo', color: 'from-sky-500 to-cyan-500' },
  { label: 'Seller', email: 'seller@fileverse.demo', color: 'from-violet-500 to-fuchsia-500' },
  { label: 'Admin', email: 'admin@fileverse.demo', color: 'from-rose-500 to-amber-500' },
]

export function ResetPasswordPage({ navigate }: { navigate: (to: string) => void }) {
  const { resetPassword } = useAuth()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const lastInFlight = useRef(false)

  useEffect(() => {
    setError(null)
  }, [email, newPassword])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading || lastInFlight.current) return
    lastInFlight.current = true
    setLoading(true)
    setError(null)
    try {
      const result = await resetPassword(email, newPassword)
      setSuccess(true)
      toast({ title: 'Password reset!', description: 'You are now signed in.' })
      setTimeout(() => navigate(getRedirectForRole(result.profile.role)), 1200)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Reset failed'
      setError(msg)
    } finally {
      setLoading(false)
      lastInFlight.current = false
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <button onClick={() => navigate('/')} className="flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center">
              <FileVerseMark size={20} className="text-white" />
            </div>
            <span className="font-bold text-lg">FileVerse</span>
          </button>

          {success ? (
            <Card className="glass-card p-8 text-center">
              <CheckCircle2 size={48} className="mx-auto text-emerald-400 mb-3" />
              <h1 className="text-2xl font-bold mb-2">Password reset!</h1>
              <p className="text-muted-foreground mb-4">Redirecting you to your dashboard…</p>
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full mx-auto" />
            </Card>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-2">
                <KeyRound size={20} className="text-violet-300" />
                <h1 className="text-3xl font-bold">Reset password</h1>
              </div>
              <p className="text-muted-foreground mb-6">
                Enter your account email and a new password. You'll be signed in immediately.
              </p>

              {error && (
                <Card className="glass-card p-4 mb-4 border-rose-400/30 bg-rose-500/5">
                  <div className="flex items-start gap-3">
                    <AlertCircle size={18} className="text-rose-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-rose-200 text-sm">Reset failed</p>
                      <p className="text-sm text-muted-foreground mt-1 break-words">{error}</p>
                    </div>
                  </div>
                </Card>
              )}

              <form onSubmit={submit} className="space-y-4">
                <div>
                  <Label htmlFor="email">Account email</Label>
                  <div className="relative mt-1">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 glass"
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="newPassword">New password</Label>
                  <div className="relative mt-1">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pl-9 pr-9 glass"
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full gap-2"
                  disabled={loading || !email.trim() || !newPassword.trim()}
                >
                  {loading ? 'Resetting…' : (
                    <>
                      Reset & sign in <ArrowRight size={16} />
                    </>
                  )}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm text-muted-foreground">
                <button onClick={() => navigate('/signin')} className="text-primary hover:underline">← Back to sign in</button>
                <span className="mx-2">·</span>
                <button onClick={() => navigate('/signup')} className="text-primary hover:underline">Create account</button>
              </div>

              <div className="mt-8 pt-6 border-t border-border">
                <p className="text-xs text-muted-foreground mb-3">Demo account emails (click to autofill):</p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_EMAILS.map((acct) => (
                    <button
                      key={acct.label}
                      type="button"
                      onClick={() => setEmail(acct.email)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border hover:bg-white/5 hover:border-primary/40 transition"
                    >
                      <div className={`w-5 h-5 rounded bg-gradient-to-br ${acct.color} flex items-center justify-center text-white text-[10px] font-bold`}>
                        {acct.label.charAt(0)}
                      </div>
                      <span className="text-xs">{acct.label}</span>
                      <code className="text-[10px] text-muted-foreground">{acct.email}</code>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="hidden lg:flex relative overflow-hidden items-center justify-center p-12 bg-gradient-to-br from-violet-900/40 via-background to-cyan-900/30 border-l border-border">
        <div className="absolute inset-0 grid-bg opacity-20" />
        <div className="absolute top-20 right-20 w-72 h-72 bg-violet-500/30 rounded-full blur-3xl" />
        <div className="absolute bottom-20 left-20 w-72 h-72 bg-cyan-500/20 rounded-full blur-3xl" />
        <div className="relative max-w-md text-center">
          <Badge variant="outline" className="mb-4 border-violet-400/40 text-violet-200 bg-violet-500/10">
            <KeyRound size={12} className="mr-1" /> Account recovery
          </Badge>
          <h2 className="text-3xl font-bold leading-tight mb-4">Locked out? No problem.</h2>
          <p className="text-muted-foreground">
            Reset your password in seconds. In demo mode there's no email verification —
            in production we'd send a one-time reset link to your inbox.
          </p>
        </div>
      </div>
    </div>
  )
}
