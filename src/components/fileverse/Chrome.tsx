'use client'

import { useFeaturedStorePath } from '@/lib/useFeaturedStorePath'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/components/providers/AuthProvider'
import { useAppTheme, type ThemeType } from '@/components/providers/ThemeProvider'
import { FileVerseMark } from '@/components/fileverse/FileVerseLogo'
import {
  Store, ShoppingCart, LayoutDashboard, Shield, LogOut, User as UserIcon,
  Settings, Menu, Search, ChevronDown, Wrench, Palette, Check,
} from 'lucide-react'

const THEMES: { id: ThemeType; name: string; swatch: string }[] = [
  { id: 'theme-purple-dark', name: 'Aurora Dark', swatch: 'linear-gradient(135deg,#7c3aed,#0891b2)' },
  { id: 'theme-rose-dark', name: 'Crimson Night', swatch: 'linear-gradient(135deg,#e11d48,#f97316)' },
  { id: 'theme-green-dark', name: 'Forest Green', swatch: 'linear-gradient(135deg,#059669,#14b8a6)' },
  { id: 'theme-amber-dark', name: 'Amber Gold', swatch: 'linear-gradient(135deg,#f59e0b,#dc2626)' },
  { id: 'theme-light', name: 'Clean White', swatch: 'linear-gradient(135deg,#f5f3ff,#e0f2fe)' },
  { id: 'theme-green-light', name: 'Mint Light', swatch: 'linear-gradient(135deg,#d1fae5,#ccfbf1)' },
]

export function ThemeSwitcher() {
  const { theme, setTheme } = useAppTheme()
  const active = THEMES.find((t) => t.id === theme) || THEMES[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="w-9 h-9 rounded-lg relative group" title="Switch theme">
          <Palette size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" />
          <span
            className="absolute bottom-1 right-1 w-2 h-2 rounded-full border border-background"
            style={{ background: active.swatch }}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 p-1">
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Theme</div>
        {THEMES.map((t) => (
          <DropdownMenuItem
            key={t.id}
            onClick={() => setTheme(t.id)}
            className="flex items-center justify-between cursor-pointer py-2 px-2 rounded-md text-sm"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="w-4 h-4 rounded-full border border-border shadow-sm"
                style={{ background: t.swatch }}
              />
              <span className={theme === t.id ? 'font-semibold' : ''}>{t.name}</span>
            </div>
            {theme === t.id && <Check size={14} className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function NavBar({ navigate, currentPath }: { navigate: (to: string) => void; currentPath: string }) {
  const { profile, seller, signOut } = useAuth()
  const storePath = useFeaturedStorePath()
  const [open, setOpen] = useState(false)

  const go = (path: string) => {
    navigate(path)
    setOpen(false)
  }

  const navItem = (path: string, label: string, icon?: React.ReactNode) => {
    const active = currentPath === path
    return (
      <button
        onClick={() => go(path)}
        className={`text-sm px-3.5 py-1.5 rounded-lg transition-all duration-300 flex items-center gap-1.5 relative group ${
          active
            ? 'text-white bg-white/8 shadow-[inset_0_0_0_1px_rgba(124,58,237,0.3)]'
            : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
        }`}
      >
        {icon}
        {label}
        {active && (
          <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
        )}
      </button>
    )
  }

  return (
    <header className="sticky top-0 z-40 backdrop-blur-2xl bg-background/60 border-b border-white/5">
      {/* Neon accent line at the bottom of the header */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        <button onClick={() => go('/')} className="flex items-center gap-2.5 mr-2 group">
          <div className="relative">
            <div className="w-9 h-9 rounded-xl fv-gradient-primary flex items-center justify-center">
              <FileVerseMark size={22} className="text-white" />
            </div>
            <div className="absolute inset-0 rounded-xl fv-gradient-primary blur-md opacity-40 -z-10" />
          </div>
          <span className="font-bold text-lg tracking-tight">File<span className="gradient-text">Verse</span></span>
          <Badge variant="outline" className="hidden sm:inline-flex text-[10px] border-cyan-400/30 text-cyan-300 bg-cyan-500/5">DEMO</Badge>
        </button>

        <nav className="hidden md:flex items-center gap-1 flex-1">
          {navItem('/marketplace', 'Marketplace', <Search size={14} />)}
          {storePath && navItem(storePath, 'Featured Store', <Store size={14} />)}
          {profile && navItem('/buyer', 'Library', <ShoppingCart size={14} />)}
          {(profile?.role === 'seller' || seller) && navItem('/seller', 'Seller Dashboard', <LayoutDashboard size={14} />)}
          {profile?.role === 'admin' && navItem('/admin', 'Admin', <Shield size={14} />)}
        </nav>

        <div className="flex-1 md:flex-initial md:ml-auto flex items-center gap-2">
          <ThemeSwitcher />
          {/* Mobile menu */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu size={18} />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-background border-border">
              <div className="py-4 flex flex-col gap-1">
                <div className="px-3 pb-3 mb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg fv-gradient-primary flex items-center justify-center">
                      <FileVerseMark size={20} className="text-white" />
                    </div>
                    <span className="font-bold">FileVerse</span>
                  </div>
                </div>
                {navItem('/marketplace', 'Marketplace', <Search size={14} />)}
                {storePath && navItem(storePath, 'Featured Store', <Store size={14} />)}
                {profile && navItem('/buyer', 'My Library', <ShoppingCart size={14} />)}
                {(profile?.role === 'seller' || seller) && navItem('/seller', 'Seller Dashboard', <LayoutDashboard size={14} />)}
                {profile?.role === 'admin' && navItem('/admin', 'Admin Dashboard', <Shield size={14} />)}
                {navItem('/setup-status', 'Setup Status', <Wrench size={14} />)}
                {profile && navItem('/profile', 'Profile', <UserIcon size={14} />)}
              </div>
            </SheetContent>
          </Sheet>

          {profile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 pr-2 pl-1">
                  <Avatar className="w-7 h-7">
                    <AvatarFallback>{(profile.fullName || profile.email)[0].toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-sm">{profile.fullName || profile.email.split('@')[0]}</span>
                  <ChevronDown size={14} className="text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium truncate">{profile.fullName || 'User'}</p>
                  <p className="text-xs text-muted-foreground truncate">{profile.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => go('/buyer')}>
                  <ShoppingCart className="mr-2 h-4 w-4" /> My Library
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => go('/seller')}>
                  <LayoutDashboard className="mr-2 h-4 w-4" /> Seller Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => go('/profile')}>
                  <Settings className="mr-2 h-4 w-4" /> Profile settings
                </DropdownMenuItem>
                {profile.role === 'admin' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => go('/admin')}>
                      <Shield className="mr-2 h-4 w-4" /> Admin
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={async () => { await signOut(); go('/') }} className="text-rose-400">
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => go('/signin')} className="hover:bg-white/5">Sign in</Button>
              <Button size="sm" onClick={() => go('/signup')} className="fv-gradient-primary border-0">
                Get started
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export function Footer({ navigate }: { navigate: (to: string) => void }) {
  const storePath = useFeaturedStorePath()
  return (
    <footer className="border-t border-border mt-16">
      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg fv-gradient-primary flex items-center justify-center">
              <FileVerseMark size={17} className="text-white" />
            </div>
            <span className="font-bold">FileVerse</span>
          </div>
          <p className="text-sm text-muted-foreground">
            The global marketplace for premium digital products. Built for creators, buyers, and operators.
          </p>
        </div>
        <div>
          <h4 className="font-semibold mb-3 text-sm">Marketplace</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><button onClick={() => navigate('/marketplace')} className="hover:text-foreground">Browse all</button></li>
            <li><button onClick={() => navigate('/marketplace?free=true')} className="hover:text-foreground">Free products</button></li>
            {storePath && <li><button onClick={() => navigate(storePath)} className="hover:text-foreground">Featured store</button></li>}
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3 text-sm">Sellers</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><button onClick={() => navigate('/signup')} className="hover:text-foreground">Become a seller</button></li>
            <li><button onClick={() => navigate('/seller')} className="hover:text-foreground">Seller dashboard</button></li>
            <li><button onClick={() => navigate('/content-policy')} className="hover:text-foreground">Content policy</button></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3 text-sm">Legal</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><button onClick={() => navigate('/terms')} className="hover:text-foreground">Terms of service</button></li>
            <li><button onClick={() => navigate('/privacy')} className="hover:text-foreground">Privacy policy</button></li>
            <li><button onClick={() => navigate('/refund-policy')} className="hover:text-foreground">Refund policy</button></li>
            <li><button onClick={() => navigate('/setup-status')} className="hover:text-foreground">Setup status</button></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} FileVerse. Built as a production-ready demo. Demo mode active.
      </div>
    </footer>
  )
}
