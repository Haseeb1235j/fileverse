// FileVerse: short full-screen scenes for the actions that matter.
// The state lives outside the pages, so a scene survives a route change: the
// next page is loaded behind it and shown when the scene ends.

import { create } from 'zustand'

export interface Moment {
  /** published: the truck takes a box away. bought: it brings one. signedIn: the shop's lights go on. */
  kind: 'published' | 'bought' | 'signedIn'
  title: string
  text?: string
  box?: { title: string; paint: string; image?: string | null }
  /** Page to open behind the scene. */
  to?: string
}

interface MomentStore {
  moment: Moment | null
  show: (moment: Moment) => void
  clear: () => void
}

export const useMoments = create<MomentStore>((set) => ({
  moment: null,
  show: (moment) => set({ moment }),
  clear: () => set({ moment: null }),
}))
