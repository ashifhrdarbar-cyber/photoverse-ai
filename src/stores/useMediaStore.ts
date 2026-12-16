import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MediaItem, SearchFilters } from '@/lib/tauri'

interface MediaState {
  items: MediaItem[]
  selectedIds: Set<string>
  filters: SearchFilters
  sortBy: SearchFilters['sort_by']
  sortOrder: SearchFilters['sort_order']
  viewMode: 'grid' | 'list' | 'masonry'
  thumbnailSize: number
  isLoading: boolean
  error: string | null
  totalCount: number
  currentPage: number
  hasMore: boolean

  // Actions
  setItems: (items: MediaItem[]) => void
  appendItems: (items: MediaItem[]) => void
  updateItem: (id: string, updates: Partial<MediaItem>) => void
  removeItem: (id: string) => void
  clearItems: () => void

  toggleSelection: (id: string) => void
  selectAll: (ids: string[]) => void
  clearSelection: () => void
  selectRange: (startId: string, endId: string) => void

  setFilters: (filters: SearchFilters) => void
  updateFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void
  clearFilters: () => void

  setSort: (sortBy: SearchFilters['sort_by'], sortOrder?: SearchFilters['sort_order']) => void
  setViewMode: (mode: 'grid' | 'list' | 'masonry') => void
  setThumbnailSize: (size: number) => void

  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setTotalCount: (count: number) => void
  setPage: (page: number) => void
  setHasMore: (hasMore: boolean) => void
}

const defaultFilters: SearchFilters = {
  sort_by: 'date_taken',
  sort_order: 'desc',
  limit: 100,
  offset: 0,
}

export const useMediaStore = create<MediaState>()(
  persist(
    (set, get) => ({
      items: [],
      selectedIds: new Set(),
      filters: defaultFilters,
      sortBy: 'date_taken',
      sortOrder: 'desc',
      viewMode: 'grid',
      thumbnailSize: 256,
      isLoading: false,
      error: null,
      totalCount: 0,
      currentPage: 0,
      hasMore: true,

      setItems: (items) => set({ items, currentPage: 0 }),
      appendItems: (items) => set((state) => ({ items: [...state.items, ...items], currentPage: state.currentPage + 1 })),
      updateItem: (id, updates) => set((state) => ({
        items: state.items.map((item) => (item.id === id ? { ...item, ...updates } : item)),
      })),
      removeItem: (id) => set((state) => ({
        items: state.items.filter((item) => item.id !== id),
        selectedIds: new Set([...state.selectedIds].filter((selectedId) => selectedId !== id)),
      })),
      clearItems: () => set({ items: [], selectedIds: new Set(), currentPage: 0, hasMore: true }),

      toggleSelection: (id) => set((state) => {
        const newSelected = new Set(state.selectedIds)
        if (newSelected.has(id)) {
          newSelected.delete(id)
        } else {
          newSelected.add(id)
        }
        return { selectedIds: newSelected }
      }),
      selectAll: (ids) => set({ selectedIds: new Set(ids) }),
      clearSelection: () => set({ selectedIds: new Set() }),
      selectRange: (startId, endId) => set((state) => {
        const items = state.items
        const startIndex = items.findIndex((item) => item.id === startId)
        const endIndex = items.findIndex((item) => item.id === endId)
        if (startIndex === -1 || endIndex === -1) return state
        const [min, max] = startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex]
        const newSelected = new Set(state.selectedIds)
        for (let i = min; i <= max; i++) {
          newSelected.add(items[i].id)
        }
        return { selectedIds: newSelected }
      }),

      setFilters: (filters) => set({ filters, currentPage: 0 }),
      updateFilter: (key, value) => set((state) => ({
        filters: { ...state.filters, [key]: value },
        currentPage: 0,
      })),
      clearFilters: () => set({ filters: defaultFilters, currentPage: 0 }),

      setSort: (sortBy, sortOrder = 'desc') => set({ sortBy, sortOrder, filters: { ...get().filters, sort_by: sortBy, sort_order: sortOrder }, currentPage: 0 }),
      setViewMode: (viewMode) => set({ viewMode }),
      setThumbnailSize: (thumbnailSize) => set({ thumbnailSize }),

      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      setTotalCount: (totalCount) => set({ totalCount }),
      setPage: (currentPage) => set({ currentPage }),
      setHasMore: (hasMore) => set({ hasMore }),
    }),
    {
      name: 'media-store',
      partialize: (state) => ({
        viewMode: state.viewMode,
        thumbnailSize: state.thumbnailSize,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
      }),
    }
  )
)
