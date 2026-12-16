import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMediaItems } from '@/lib/tauri'
import { MediaGrid } from '@/components/media/MediaGrid'
import { useMediaStore } from '@/stores/useMediaStore'
import { Loader2, Video, Filter } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SearchFilters, MediaType } from '@/lib/tauri'

export function Videos() {
  const { filters, setFilters, setLoading, setError, setTotalCount, setHasMore, items, appendItems } = useMediaStore()

  const videoFilters: SearchFilters = {
    ...filters,
    media_types: [MediaType.Video],
  }

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useQuery({
    queryKey: ['media', 'videos', videoFilters],
    queryFn: async () => {
      setLoading(true)
      try {
        return await getMediaItems(videoFilters, videoFilters.limit, videoFilters.offset)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load videos')
        throw err
      } finally {
        setLoading(false)
      }
    },
    placeholderData: (previousData) => previousData,
  })

  useEffect(() => {
    if (data) {
      if (videoFilters.offset === 0 || videoFilters.offset === undefined) {
        useMediaStore.getState().setItems(data)
      } else {
        appendItems(data)
      }
      setTotalCount(data.length)
      setHasMore(data.length === (videoFilters.limit || 100))
    }
  }, [data, videoFilters.offset, appendItems, setTotalCount, setHasMore])

  const handleLoadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
    }
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Video className="w-8 h-8 text-primary-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Videos</h1>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-surface-500" />
          <span className="text-sm text-surface-500">{items.length} videos</span>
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
            <p>Failed to load videos: {error.message}</p>
          </div>
        )}

        <MediaGrid items={items} />

        {hasNextPage && (
          <div className="flex justify-center p-4">
            <button onClick={handleLoadMore} disabled={isFetchingNextPage} className="btn-secondary">
              {isFetchingNextPage ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Load More'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
