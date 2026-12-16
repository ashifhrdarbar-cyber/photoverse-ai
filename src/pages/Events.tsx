import { Calendar, Loader2, Filter, Plus } from 'lucide-react'
import { useMediaStore } from '@/stores/useMediaStore'
import { MediaGrid } from '@/components/media/MediaGrid'
import { useUIStore } from '@/stores/useUIStore'

export function Events() {
  const { addToast, openModal } = useUIStore()
  const { items } = useMediaStore()

  const handleCreateEvent = () => {
    openModal('create-event', {})
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Calendar className="w-8 h-8 text-primary-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Events</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCreateEvent} className="btn-primary">
            <Plus className="w-4 h-4" />
            <span>New Event</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="text-center py-12">
          <Calendar className="w-16 h-16 text-surface-300 dark:text-surface-700 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">Events</h3>
          <p className="text-surface-500 dark:text-surface-400 mb-6">Events will be automatically detected from your photos</p>
          <button onClick={handleCreateEvent} className="btn-primary">
            <Plus className="w-4 h-4" />
            <span>Create Event</span>
          </button>
        </div>
      </div>
    </div>
  )
}
