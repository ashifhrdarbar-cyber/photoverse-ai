import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getFavorites } from '@/lib/tauri'
import { MediaGrid } from '@/components/media/MediaGrid'
import { useMediaStore } from '@/stores/useMediaStore'
import { Loader2, Heart, Filter } from 'lucide-react'
import { SearchFilters, MediaType } from '@/lib/tauri'

export function Favorites() {
  const { filters, setFilters, setLoading, setError, setTotalCount, setHasMore, hasMore: hasNextPage, items, appendItems } = useMediaStore()

  const favoriteFilters: SearchFilters = {
    ...filters,
    is_favorite: true,
  }

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['media', 'favorites', favoriteFilters],
    queryFn: async () => {
      setLoading(true)
      try {
        return await getFavorites(favoriteFilters.limit, favoriteFilters.offset)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load favorites')
        throw err
      } finally {
        setLoading(false)
      }
    },
    placeholderData: (previousData) => previousData,
  })

  useEffect(() => {
    if (data) {
      if (favoriteFilters.offset === 0 || favoriteFilters.offset === undefined) {
        useMediaStore.getState().setItems(data)
      } else {
        appendItems(data)
      }
      setTotalCount(data.length)
      setHasMore(data.length === (favoriteFilters.limit || 100))
    }
  }, [data, favoriteFilters.offset, appendItems, setTotalCount, setHasMore])

  const handleLoadMore = () => {
    if (hasNextPage && !isFetching) {
      setFilters({ ...filters, offset: (filters.offset ?? 0) + (filters.limit ?? 100) })
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Heart className="w-8 h-8 text-red-500 fill-current" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Favorites</h1>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-surface-500" />
          <span className="text-sm text-surface-500">{items.length} favorites</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto relative">
        {isLoading && items.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center h-full text-red-500">
            <p>Failed to load favorites: {error.message}</p>
          </div>
        )}

        <MediaGrid items={items} />

        {hasNextPage && (
          <div className="flex justify-center p-4">
            <button onClick={handleLoadMore} disabled={isFetching} className="btn-secondary">
              {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Load More'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
