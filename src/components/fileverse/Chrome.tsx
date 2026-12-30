'use client'

import { useFeaturedStorePath } from '@/lib/useFeaturedStorePath'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/components/providers/AuthProvider'
import { useAppTheme } from '@/components/providers/ThemeProvider'
import { FileVerseMark } from '@/components/fileverse/FileVerseLogo'
import {
  Store, ShoppingCart, LayoutDashboard, Shield, LogOut, User as UserIcon,
  Settings, Menu, Search, ChevronDown, Wrench, Sun, Moon,
} from 'lucide-react'

export function ThemeSwitcher() {
  const { theme, setTheme } = useAppTheme()
  const night = theme === 'night'
  const label = night ? 'Switch to day colours' : 'Switch to night colours'
  return (
    <Button variant="ghost" size="icon" title={label} aria-label={label} onClick={() => setTheme(night ? 'day' : 'night')}>
      {night ? <Sun size={18} /> : <Moon size={18} />}
    </Button>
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
        className={`text-[15px] font-semibold whitespace-nowrap px-3.5 py-2 rounded-xl transition-colors flex items-center gap-2 ${
          active
            ? 'bg-foreground text-background'
            : 'hover:bg-accent'
        }`}
      >
        {icon}
        {label}
      </button>
    )
  }

  return (
    <header className="sticky top-3 mt-3 z-40 px-3 sm:px-6">
      <div className="max-w-7xl mx-auto px-3 h-16 flex items-center gap-3 bg-card rounded-2xl">
        <button onClick={() => go('/')} className="flex items-center gap-2.5 mr-3">
          <span className="w-9 h-9 rounded-xl fv-gradient-primary flex items-center justify-center">
            <FileVerseMark size={22} />
          </span>
          <span className="font-display text-xl">FileVerse</span>
        </button>

        <nav className="hidden lg:flex items-center gap-1 flex-1">
          {navItem('/marketplace', 'Marketplace', <Search size={14} />)}
          {storePath && navItem(storePath, 'Featured Store', <Store size={14} />)}
          {profile && navItem('/buyer', 'Library', <ShoppingCart size={14} />)}
          {(profile?.role === 'seller' || seller) && navItem('/seller', 'Seller Dashboard', <LayoutDashboard size={14} />)}
          {profile?.role === 'admin' && navItem('/admin', 'Admin', <Shield size={14} />)}
        </nav>

        <div className="flex-1 lg:flex-initial ml-auto flex items-center justify-end gap-2">
          <ThemeSwitcher />
          {/* Mobile menu */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu size={18} />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-background border-border">
              <div className="py-4 flex flex-col gap-1">
                <div className="px-3 pb-3 mb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg fv-gradient-primary flex items-center justify-center">
                      <FileVerseMark size={20} />
                    </div>
                    <span className="font-bold">FileVerse</span>
                  </div>
                </div>
                {navItem('/marketplace', 'Marketplace', <Search size={14} />)}
                {storePath && navItem(storePath, 'Featured Store', <Store size={14} />)}
                {profile && navItem('/buyer', 'My Library', <ShoppingCart size={14} />)}
                {(profile?.role === 'seller' || seller) && navItem('/seller', 'Seller Dashboard', <LayoutDashboard size={14} />)}
                {profile?.role === 'admin' && navItem('/admin', 'Admin Dashboard', <Shield size={14} />)}
                {profile?.role === 'admin' && navItem('/setup-status', 'Setup Status', <Wrench size={14} />)}
                {profile && navItem('/profile', 'Profile', <UserIcon size={14} />)}
                {!profile && navItem('/signup', 'Create account', <UserIcon size={14} />)}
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
                  <span className="hidden xl:inline text-sm">{profile.fullName || profile.email.split('@')[0]}</span>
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
              <Button variant="ghost" size="sm" onClick={() => go('/signin')} className="hover:bg-foreground/5">Sign in</Button>
              <Button size="sm" onClick={() => go('/signup')} className="hidden sm:inline-flex fv-gradient-primary border-0">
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
    <footer className="bg-card mt-16">
      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg fv-gradient-primary flex items-center justify-center">
              <FileVerseMark size={17} />
            </div>
            <span className="font-bold">FileVerse</span>
          </div>
          <p className="text-sm text-muted-foreground">
            A marketplace for digital products: templates, prompts, code kits and more.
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
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} FileVerse
      </div>
    </footer>
  )
}
