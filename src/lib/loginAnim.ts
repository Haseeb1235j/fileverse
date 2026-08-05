// FileVerse — global login-success animation state.
// Lives at the Shell level (page.tsx) so the animation survives the route
// change: the dashboard renders UNDERNEATH the overlay, and the final
// fade-out reveals it — instead of the overlay dying with the auth page.

import { create } from 'zustand'

export interface LoginAnim {
  name: string
  role: 'buyer' | 'seller' | 'admin'
}

interface LoginAnimStore {
  anim: LoginAnim | null
  show: (anim: LoginAnim) => void
  clear: () => void
}

export const useLoginAnim = create<LoginAnimStore>((set) => ({
  anim: null,
  show: (anim) => set({ anim }),
  clear: () => set({ anim: null }),
}))
