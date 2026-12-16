import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UIState {
  // Sidebar
  sidebarOpen: boolean
  sidebarWidth: number
  activeSidebarSection: string

  // Modals
  modals: Record<string, { open: boolean; data?: unknown }>

  // Toasts
  toasts: Array<{ id: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; duration?: number }>

  // Viewer
  viewerOpen: boolean
  viewerMediaId: string | null
  viewerIndex: number
  viewerItems: string[]

  // Theme
  theme: 'light' | 'dark' | 'system'

  // Actions
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setSidebarWidth: (width: number) => void
  setActiveSidebarSection: (section: string) => void

  openModal: (id: string, data?: unknown) => void
  closeModal: (id: string) => void
  closeAllModals: () => void

  addToast: (message: string, type: 'success' | 'error' | 'warning' | 'info', duration?: number) => void
  removeToast: (id: string) => void

  openViewer: (mediaId: string, items: string[], index: number) => void
  closeViewer: () => void
  setViewerIndex: (index: number) => void
  navigateViewer: (direction: 'next' | 'prev') => void

  setTheme: (theme: 'light' | 'dark' | 'system') => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      sidebarWidth: 280,
      activeSidebarSection: 'library',
      modals: {},
      toasts: [],
      viewerOpen: false,
      viewerMediaId: null,
      viewerIndex: 0,
      viewerItems: [],
      theme: 'system',

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
      setActiveSidebarSection: (activeSidebarSection) => set({ activeSidebarSection }),

      openModal: (id, data) => set((state) => ({
        modals: { ...state.modals, [id]: { open: true, data } },
      })),
      closeModal: (id) => set((state) => {
        const newModals = { ...state.modals }
        delete newModals[id]
        return { modals: newModals }
      }),
      closeAllModals: () => set({ modals: {} }),

      addToast: (message, type, duration = 5000) => set((state) => ({
        toasts: [...state.toasts, { id: crypto.randomUUID(), message, type, duration }],
      })),
      removeToast: (id) => set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      })),

      openViewer: (viewerMediaId, viewerItems, viewerIndex) => set({
        viewerOpen: true,
        viewerMediaId,
        viewerItems,
        viewerIndex,
      }),
      closeViewer: () => set({ viewerOpen: false, viewerMediaId: null, viewerItems: [], viewerIndex: 0 }),
      setViewerIndex: (viewerIndex) => set({ viewerIndex }),
      navigateViewer: (direction) => set((state) => {
        if (state.viewerItems.length === 0) return state
        let newIndex = state.viewerIndex
        if (direction === 'next') {
          newIndex = (state.viewerIndex + 1) % state.viewerItems.length
        } else {
          newIndex = (state.viewerIndex - 1 + state.viewerItems.length) % state.viewerItems.length
        }
        return {
          viewerIndex: newIndex,
          viewerMediaId: state.viewerItems[newIndex],
        }
      }),

      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'ui-store',
      partialize: (state) => ({
        sidebarOpen: state.sidebarOpen,
        sidebarWidth: state.sidebarWidth,
        theme: state.theme,
      }),
    }
  )
)
