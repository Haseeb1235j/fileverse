'use client'

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react'
import type { Profile, SellerProfile } from '@/lib/types'
import * as authService from '@/lib/authService'
import { clearApiCache } from '@/lib/apiClient'

interface AuthContextValue {
  profile: Profile | null
  seller: SellerProfile | null
  loading: boolean
  refresh: () => Promise<void>
  signIn: (email: string, password: string) => Promise<authService.AuthResult>
  signUp: (input: { email: string; password: string; fullName?: string; role?: 'buyer' | 'seller'; storeName?: string; storeSlug?: string }) => Promise<authService.AuthResult>
  signOut: () => Promise<void>
  loginDemo: (role: 'buyer' | 'seller' | 'admin') => Promise<authService.AuthResult>
  resetPassword: (email: string, newPassword: string) => Promise<authService.AuthResult>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await authService.getCurrentUser()
      setProfile(data.profile)
      setSeller(data.seller)
    } catch {
      setProfile(null)
      setSeller(null)
    } finally {
      setLoading(false)
    }
  }, [])

  // On mount: load current user from cookie session
  useEffect(() => {
    refresh()
  }, [refresh])

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authService.signIn(email, password)
    clearApiCache() // user changed — never serve another user's cached data
    setProfile(result.profile)
    setSeller(result.seller)
    return result
  }, [])

  const signUp = useCallback(async (input: { email: string; password: string; fullName?: string; role?: 'buyer' | 'seller'; storeName?: string; storeSlug?: string }) => {
    const result = await authService.signUp(input)
    clearApiCache()
    setProfile(result.profile)
    setSeller(result.seller)
    return result
  }, [])

  const signOut = useCallback(async () => {
    await authService.signOut()
    clearApiCache()
    setProfile(null)
    setSeller(null)
  }, [])

  const loginDemo = useCallback(async (role: 'buyer' | 'seller' | 'admin') => {
    const result = await authService.loginDemo(role)
    clearApiCache()
    setProfile(result.profile)
    setSeller(result.seller)
    return result
  }, [])

  const resetPassword = useCallback(async (email: string, newPassword: string) => {
    const result = await authService.resetPassword(email, newPassword)
    setProfile(result.profile)
    setSeller(result.seller)
    return result
  }, [])

  return (
    <AuthContext.Provider value={{ profile, seller, loading, refresh, signIn, signUp, signOut, loginDemo, resetPassword }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
