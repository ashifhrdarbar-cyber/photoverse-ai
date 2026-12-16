import { HardDrive, Loader2, Filter, WifiOff, Download, RefreshCw } from 'lucide-react'
import { useMediaStore } from '@/stores/useMediaStore'
import { MediaGrid } from '@/components/media/MediaGrid'
import { SearchFilters } from '@/lib/tauri'

export function OfflineMedia() {
  const { filters, setFilters, setLoading, setError, setTotalCount, setHasMore, items, appendItems } = useMediaStore()

  const offlineFilters: SearchFilters = {
    ...filters,
    is_offline: true,
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <HardDrive className="w-8 h-8 text-primary-500" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Offline Media</h1>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-surface-500" />
          <span className="text-sm text-surface-500">{items.length} offline items</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
          <div className="flex items-center gap-3">
            <WifiOff className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-medium text-amber-900 dark:text-amber-100">Offline Media Detected</p>
              <p className="text-sm text-amber-700 dark:text-amber-300">These photos and videos are on drives that are currently not connected. Connect the drive to access the full-resolution files.</p>
            </div>
          </div>
        </div>

        <MediaGrid items={items} />
      </div>
    </div>
  )
}
