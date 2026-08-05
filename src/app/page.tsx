'use client'

import { useEffect } from 'react'
import { useRouter, matchRoute } from '@/lib/router'
import { AuthProvider } from '@/components/providers/AuthProvider'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { ErrorBoundary } from '@/components/providers/ErrorBoundary'
import { NavBar, Footer } from '@/components/fileverse/Chrome'
import { DemoBanner } from '@/components/fileverse/DemoBanner'
import { LoginSuccessAnimation } from '@/components/fileverse/LoginSuccessAnimation'
import { useLoginAnim } from '@/lib/loginAnim'
import { getRedirectForRole } from '@/lib/authService'
import { LandingPage } from '@/components/fileverse/pages/LandingPage'
import { MarketplacePage } from '@/components/fileverse/pages/MarketplacePage'
import { ProductDetailsPage } from '@/components/fileverse/pages/ProductDetailsPage'
import { StorefrontPage } from '@/components/fileverse/pages/StorefrontPage'
import { AuthPage } from '@/components/fileverse/pages/AuthPage'
import { ResetPasswordPage } from '@/components/fileverse/pages/ResetPasswordPage'
import { CheckoutSuccessPage } from '@/components/fileverse/pages/CheckoutSuccessPage'
import { BuyerDashboardPage } from '@/components/fileverse/pages/BuyerDashboardPage'
import { SellerDashboardPage } from '@/components/fileverse/pages/SellerDashboardPage'
import { AdminDashboardPage } from '@/components/fileverse/pages/AdminDashboardPage'
import { ProfilePage, SetupStatusPage, LegalPage } from '@/components/fileverse/pages/ProfilePages'

export default function Home() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ErrorBoundary>
          <Shell />
        </ErrorBoundary>
      </AuthProvider>
    </ThemeProvider>
  )
}

function Shell() {
  const { route, navigate } = useRouter()
  const { name, params } = matchRoute(route.path)
  const { anim, clear } = useLoginAnim()

  // Update document title
  useEffect(() => {
    const titles: Record<string, string> = {
      landing: 'FileVerse — Global Digital Products Marketplace',
      marketplace: 'Marketplace — FileVerse',
      product: 'Product — FileVerse',
      store: 'Store — FileVerse',
      buyer: 'My Library — FileVerse',
      seller: 'Seller Dashboard — FileVerse',
      'seller-growth': 'Seller Growth — FileVerse',
      admin: 'Admin — FileVerse',
      profile: 'Profile — FileVerse',
      'setup-status': 'Setup Status — FileVerse',
      signin: 'Sign in — FileVerse',
      signup: 'Sign up — FileVerse',
      'reset-password': 'Reset Password — FileVerse',
      'checkout-success': 'Payment Successful — FileVerse',
      terms: 'Terms — FileVerse',
      privacy: 'Privacy — FileVerse',
      'refund-policy': 'Refund Policy — FileVerse',
      'content-policy': 'Content Policy — FileVerse',
      'not-found': 'Not found — FileVerse',
    }
    document.title = titles[name] || 'FileVerse'
  }, [name])

  const showChrome = !['signin', 'signup', 'reset-password'].includes(name)

  return (
    <div className="min-h-screen flex flex-col">
      {showChrome && <DemoBanner />}
      {showChrome && <NavBar navigate={navigate} currentPath={route.path} />}

      <main className="flex-1">
        {/* Keyed wrapper: every route change gets a smooth fade-up entrance */}
        <div key={`${name}:${JSON.stringify(params)}`} className="fv-page-enter">
          <RouteRenderer
            name={name}
            params={params}
            query={route.query}
            navigate={navigate}
          />
        </div>
      </main>

      {showChrome && <Footer navigate={navigate} />}

      {/* Login success animation — lives at the Shell level so it survives the
          route change: navigation happens while the screen is covered (onReveal),
          then the overlay fades out revealing the dashboard underneath. */}
      {anim && (
        <LoginSuccessAnimation
          name={anim.name}
          role={anim.role}
          onReveal={() => navigate(getRedirectForRole(anim.role))}
          onComplete={clear}
        />
      )}
    </div>
  )
}

function RouteRenderer({
  name, params, query, navigate,
}: {
  name: string
  params: Record<string, string>
  query: Record<string, string>
  navigate: (to: string) => void
}) {
  switch (name) {
    case 'landing':
      return <LandingPage navigate={navigate} />
    case 'marketplace':
      return <MarketplacePage navigate={navigate} initialQuery={query} />
    case 'product':
      return <ProductDetailsPage productId={params.id} navigate={navigate} affiliateCode={query.ref} />
    case 'store':
      return <StorefrontPage slug={params.slug} navigate={navigate} />
    case 'buyer':
      return <BuyerDashboardPage navigate={navigate} />
    case 'seller':
      return <SellerDashboardPage navigate={navigate} />
    case 'admin':
      return <AdminDashboardPage navigate={navigate} />
    case 'profile':
      return <ProfilePage navigate={navigate} />
    case 'setup-status':
      return <SetupStatusPage />
    case 'signin':
      return <AuthPage mode="signin" navigate={navigate} />
    case 'signup':
      return <AuthPage mode="signup" navigate={navigate} />
    case 'reset-password':
      return <ResetPasswordPage navigate={navigate} />
    case 'checkout-success':
      return <CheckoutSuccessPage navigate={navigate} query={query} />
    case 'terms':
      return <LegalPage kind="terms" navigate={navigate} />
    case 'privacy':
      return <LegalPage kind="privacy" navigate={navigate} />
    case 'refund-policy':
      return <LegalPage kind="refund-policy" navigate={navigate} />
    case 'content-policy':
      return <LegalPage kind="content-policy" navigate={navigate} />
    case 'not-found':
    default:
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-6">
          <div className="glass-card p-10 text-center max-w-md">
            <div className="text-6xl mb-3">🪐</div>
            <h1 className="text-2xl font-bold mb-2">Page not found</h1>
            <p className="text-muted-foreground mb-5">
              The page you're looking for doesn't exist or has moved.
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => navigate('/')}
                className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
              >
                Go home
              </button>
              <button
                onClick={() => navigate('/marketplace')}
                className="px-4 py-2 rounded-md border border-border text-sm font-medium hover:bg-white/5"
              >
                Browse marketplace
              </button>
            </div>
          </div>
        </div>
      )
  }
}
