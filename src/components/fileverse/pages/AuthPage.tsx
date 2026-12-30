'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/components/providers/AuthProvider'
import { useMoments } from '@/lib/moments'
import { getRedirectForRole } from '@/lib/authService'
import { FileVerseMark } from '@/components/fileverse/FileVerseLogo'
import type { Profile, SellerProfile } from '@/lib/types'
import { DEMO_ACCOUNTS as DEMO_LOGINS, DEMO_ROLES } from '@/lib/demoAccounts'
import {
  Mail, Lock, User as UserIcon, Store, AlertCircle, ArrowRight, KeyRound, Eye, EyeOff,
  
} from 'lucide-react'

interface Props {
  mode: 'signin' | 'signup'
  navigate: (to: string) => void
  /** Set when the visitor named a store on the home page, even if they left it empty. */
  storeName?: string
}

const DEMO_ACCOUNTS = [
  { kind: 'buyer' as const, label: 'Buyer', email: DEMO_LOGINS.buyer.email, color: 'bg-[#2f86a8]', desc: 'Browse & buy products' },
  { kind: 'seller' as const, label: 'Seller', email: DEMO_LOGINS.seller.email, color: 'bg-[#d63a13]', desc: 'Manage the sample store' },
  { kind: 'admin' as const, label: 'Admin', email: DEMO_LOGINS.admin.email, color: 'bg-[#0d2c44]', desc: 'Moderate the marketplace' },
].filter((acct) => DEMO_ROLES.includes(acct.kind))

// Staggered entrance for the form column
const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}
const rise = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as const } },
}

export function AuthPage({ mode, navigate, storeName: chosenName }: Props) {
  const { signIn, signUp, loginDemo } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<'buyer' | 'seller'>(chosenName === undefined ? 'buyer' : 'seller')
  const [storeName, setStoreName] = useState(chosenName ?? '')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingDemo, setLoadingDemo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const showMoment = useMoments((s) => s.show)
  // Track which demo account email the user tried, so we can offer reset
  const lastInFlight = useRef(false)

  const isSignup = mode === 'signup'

  // Clear error immediately when user changes anything
  useEffect(() => {
    setError(null)
  }, [mode, email, password, fullName, role, storeName])

  const redirectAfterAuth = (profile: Profile) => {
    const name = profile.fullName || profile.email.split('@')[0]
    showMoment({
      kind: 'signedIn',
      title: isSignup ? `Welcome, ${name}!` : `Welcome back, ${name}!`,
      to: getRedirectForRole(profile.role),
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Prevent double-click duplicate requests
    if (loading || lastInFlight.current) return
    lastInFlight.current = true
    setLoading(true)
    setError(null)
    try {
      let result: { profile: Profile; seller: SellerProfile | null; message?: string; recovered?: boolean }
      if (isSignup) {
        result = await signUp({ email, password, fullName, role, storeName })
      } else {
        result = await signIn(email, password)
      }
      // The success animation serves as the success feedback (no toast needed)
      redirectAfterAuth(result.profile)
    } catch (e) {
      // SINGLE error message: only show inline error card, no toast (prevents duplicate)
      const msg = e instanceof Error ? e.message : 'Authentication failed. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
      lastInFlight.current = false
    }
  }

  const handleDemo = async (acct: typeof DEMO_ACCOUNTS[number]) => {
    if (loadingDemo || lastInFlight.current) return
    lastInFlight.current = true
    setLoadingDemo(acct.kind)
    setError(null)
    // Pre-fill email so the user sees what account is being used
    setEmail(acct.email)
    setPassword(DEMO_LOGINS[acct.kind].password)
    try {
      const result = await loginDemo(acct.kind)
      // The success animation serves as the success feedback (no toast needed)
      redirectAfterAuth(result.profile)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Demo sign in failed'
      setError(msg)
    } finally {
      setLoadingDemo(null)
      lastInFlight.current = false
    }
  }

  useEffect(() => {
    document.title = isSignup ? 'Sign up — FileVerse' : 'Sign in — FileVerse'
  }, [isSignup])

  return (
    <div className="min-h-screen grid lg:grid-cols-2 relative overflow-hidden">

      {/* Left — form */}
      <div className="relative flex items-center justify-center p-6 sm:p-12">
        <motion.div
          className="w-full max-w-md"
          variants={stagger}
          initial="hidden"
          animate="show"
          key={mode}
        >
          <motion.button variants={rise} onClick={() => navigate('/')} className="flex items-center gap-2.5 mb-8 group">
            <span className="w-9 h-9 rounded-xl fv-gradient-primary flex items-center justify-center">
              <FileVerseMark size={22} />
            </span>
            <span className="font-display text-xl">FileVerse</span>
          </motion.button>

          <motion.div variants={rise}>
            <h1 className="text-4xl sm:text-5xl mb-3">
              {isSignup ? (
                chosenName ? `Let’s open ${chosenName}` : 'Create your account'
              ) : (
                'Welcome back'
              )}
            </h1>
            <p className="text-muted-foreground mb-6">
              {isSignup
                ? 'Buy and sell digital products in one place.'
                : 'Sign in to access your library and storefront.'}
            </p>
          </motion.div>

          {/* SINGLE inline error card (no toast duplicates) */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              >
                <Card className="glass-card p-4 mb-4 border-rose-400/30 bg-rose-500/5">
                  <div className="flex items-start gap-3">
                    <AlertCircle size={18} className="text-rose-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-rose-200 text-sm">
                        {isSignup ? 'Sign up failed' : 'Sign in failed'}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1 break-words">{error}</p>
                      {/* Action buttons — only show contextually relevant ones */}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {/* "Reset password" — shown for credential errors on both pages */}
                        {(error.toLowerCase().includes('invalid') || error.toLowerCase().includes('password')) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 h-7"
                            onClick={() => navigate('/reset-password')}
                          >
                            <KeyRound size={12} /> Reset password
                          </Button>
                        )}
                        {/* "Sign in instead" — ONLY on signup page (where the user might want to switch to login).
                            Never show on the login page itself. */}
                        {isSignup && (error.toLowerCase().includes('already') || error.toLowerCase().includes('email')) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7"
                            onClick={() => navigate('/signin')}
                          >
                            Sign in instead
                          </Button>
                        )}
                        {/* "Create account" — only on login page if email doesn't exist */}
                        {!isSignup && error.toLowerCase().includes('invalid') && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7"
                            onClick={() => navigate('/signup')}
                          >
                            Create an account
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="space-y-4">
            {isSignup && (
              <motion.div variants={rise}>
                <Label htmlFor="fullName">Full name</Label>
                <div className="relative mt-1.5 fv-field">
                  <UserIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors z-10" />
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} className="pl-9 h-11 glass rounded-xl" placeholder="Your name" autoComplete="name" />
                </div>
              </motion.div>
            )}
            <motion.div variants={rise}>
              <Label htmlFor="email">Email</Label>
              <div className="relative mt-1.5 fv-field">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors z-10" />
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 h-11 glass rounded-xl"
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
            </motion.div>
            <motion.div variants={rise}>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isSignup && (
                  <button
                    type="button"
                    onClick={() => navigate('/reset-password')}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1.5 fv-field">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors z-10" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-9 h-11 glass rounded-xl"
                  placeholder="Min 6 characters"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors z-10"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {!isSignup && DEMO_ROLES.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  Demo passwords: {DEMO_ROLES.map((r) => DEMO_LOGINS[r].password).join(' · ')}
                </p>
              )}
            </motion.div>

            {isSignup && (
              <>
                <motion.div variants={rise}>
                  <Label>Account type</Label>
                  <div className="grid grid-cols-2 gap-2.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => setRole('buyer')}
                      className={`relative p-3.5 rounded-xl border text-left transition-all duration-300 overflow-hidden ${role === 'buyer' ? 'border-cyan-400/60 bg-cyan-500/10' : 'border-border glass hover:border-cyan-400/40 hover:bg-foreground/[0.04]'}`}
                    >
                      {role === 'buyer' && (
                        <motion.div layoutId="role-glow" className="absolute inset-0 bg-cyan-500/10 pointer-events-none" />
                      )}
                      <UserIcon size={16} className={`mb-1.5 ${role === 'buyer' ? 'text-cyan-300' : ''}`} />
                      <div className="text-sm font-medium">Buyer</div>
                      <div className="text-xs text-muted-foreground">Buy & download products</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('seller')}
                      className={`relative p-3.5 rounded-xl border text-left transition-all duration-300 overflow-hidden ${role === 'seller' ? 'border-violet-400/60 bg-violet-500/10' : 'border-border glass hover:border-violet-400/40 hover:bg-foreground/[0.04]'}`}
                    >
                      {role === 'seller' && (
                        <motion.div layoutId="role-glow" className="absolute inset-0 bg-violet-500/10 pointer-events-none" />
                      )}
                      <Store size={16} className={`mb-1.5 ${role === 'seller' ? 'text-violet-300' : ''}`} />
                      <div className="text-sm font-medium">Seller</div>
                      <div className="text-xs text-muted-foreground">Open a storefront</div>
                    </button>
                  </div>
                </motion.div>
                <AnimatePresence>
                  {role === 'seller' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <Label htmlFor="storeName">Store name (optional)</Label>
                      <div className="fv-field mt-1.5">
                        <Input
                          id="storeName"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          className="glass h-11 rounded-xl"
                          placeholder={fullName ? `${fullName}'s Store` : 'My Store'}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}

            <motion.div variants={rise}>
              <Button
                type="submit"
                size="lg"
                className="w-full gap-2 h-12 rounded-xl text-base font-semibold "
                disabled={loading || (!email.trim() || !password.trim())}
              >
                {loading
                  ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/80 border-t-transparent rounded-full animate-spin" />
                      {isSignup ? 'Creating account…' : 'Signing in…'}
                    </>
                  )
                  : (
                    <>
                      {isSignup ? 'Create account' : 'Sign in'}
                      <ArrowRight size={16} />
                    </>
                  )}
              </Button>
            </motion.div>
          </form>

          <motion.div variants={rise} className="mt-6 text-center text-sm text-muted-foreground">
            {isSignup ? (
              <>Already have an account? <button onClick={() => navigate('/signin')} className="text-primary hover:underline">Sign in</button></>
            ) : (
              <>New here? <button onClick={() => navigate('/signup')} className="text-primary hover:underline">Create an account</button></>
            )}
          </motion.div>

          {/* Demo accounts, one-click login. Local development only. */}
          {DEMO_ACCOUNTS.length > 0 && (
          <motion.div variants={rise} className="mt-8 pt-6 border-t border-border">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Quick demo login (1-click)</p>
              <Badge variant="outline" className="text-[11px] border-cyan-400/30 text-cyan-300 bg-cyan-500/5">no signup</Badge>
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acct) => {
                const isLoadingThis = loadingDemo === acct.kind
                return (
                  <button
                    key={acct.kind}
                    type="button"
                    onClick={() => handleDemo(acct)}
                    disabled={loading || loadingDemo !== null}
                    className="group w-full text-left flex items-center gap-3 p-3 rounded-xl border border-border glass hover:bg-foreground/[0.05] hover:border-primary/40 transition-all duration-300 disabled:opacity-50"
                  >
                    <div className={`w-10 h-10 rounded-xl ${acct.color} flex items-center justify-center text-white font-bold flex-shrink-0 transition-transform duration-300`}>
                      {isLoadingThis ? (
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        acct.label.charAt(0)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{acct.label}</span>
                        <code className="text-[11px] text-muted-foreground bg-foreground/5 px-1.5 py-0.5 rounded truncate">{acct.email}</code>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {isLoadingThis ? 'Signing in…' : acct.desc}
                      </p>
                    </div>
                    {!isLoadingThis && (
                      <ArrowRight size={14} className="text-muted-foreground flex-shrink-0 group-hover:translate-x-1 group-hover:text-foreground transition-all duration-300" />
                    )}
                  </button>
                )
              })}
            </div>
          </motion.div>
          )}
        </motion.div>
      </div>

      <div className="hidden lg:block bg-[#0f3350] bg-cover bg-bottom" style={{ backgroundImage: 'url(/world/night.jpg)' }} />
    </div>
  )
}
