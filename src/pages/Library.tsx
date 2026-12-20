import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMediaItems } from '@/lib/tauri'
import { MediaGrid } from '@/components/media/MediaGrid'
import { useMediaStore } from '@/stores/useMediaStore'
import { Loader2, Image, Filter } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Library() {
  const { filters, setFilters, setLoading, setError, setTotalCount, setHasMore, hasMore: hasNextPage, items, appendItems } = useMediaStore()

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['media', 'library', filters],
    queryFn: async () => {
      setLoading(true)
      try {
        const result = await getMediaItems(filters, filters.limit, filters.offset)
        return result
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load media')
        throw err
      } finally {
        setLoading(false)
      }
    },
    placeholderData: (previousData) => previousData,
  })

  useEffect(() => {
    if (data) {
      if (filters.offset === 0 || filters.offset === undefined) {
        useMediaStore.getState().setItems(data)
      } else {
        appendItems(data)
      }
      setTotalCount(data.length)
      setHasMore(data.length === (filters.limit || 100))
    }
  }, [data, filters.offset, appendItems, setTotalCount, setHasMore])

  const handleLoadMore = () => {
    if (hasNextPage && !isFetching) {
      setFilters({ ...filters, offset: (filters.offset ?? 0) + (filters.limit ?? 100) })
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Image className="w-8 h-8 text-primary-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">All Photos</h1>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-surface-500" />
          <span className="text-sm text-surface-500">
            {items.length} items
          </span>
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
            <p>Failed to load media: {error.message}</p>
          </div>
        )}

        <MediaGrid
          items={items}
          onItemClick={(item) => {
            // Open viewer
          }}
        />

        {hasNextPage && (
          <div className="flex justify-center p-4">
            <button
              onClick={handleLoadMore}
              disabled={isFetching}
              className="btn-secondary"
            >
              {isFetching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                'Load More'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
