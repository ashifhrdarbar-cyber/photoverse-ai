import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPeople, getPerson, getFacesForMedia } from '@/lib/tauri'
import { Person, Face, MediaItem } from '@/lib/tauri'
import { Loader2, Users, User, Search, Plus, Heart, MoreHorizontal, Image } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatFileSize, formatRelativeTime } from '@/lib/utils'
import { useUIStore } from '@/stores/useUIStore'
import { useMediaStore } from '@/stores/useMediaStore'

export function People() {
  const { addToast, openModal } = useUIStore()
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null)
  const [personMedia, setPersonMedia] = useState<MediaItem[]>([])
  const [showPersonDetail, setShowPersonDetail] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const { data: people, isLoading, error } = useQuery({
    queryKey: ['people'],
    queryFn: getPeople,
  })

  const filteredPeople = people?.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.display_name?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || []

  const handlePersonClick = async (person: Person) => {
    setSelectedPerson(person)
    setShowPersonDetail(true)

    // Fetch faces/media for this person
    try {
      // This would need a new API endpoint to get media for a person
      // For now, we'll use the existing getFacesForMedia on each media item
    } catch (err) {
      addToast('Failed to load person details', 'error')
    }
  }

  const handleCreatePerson = () => {
    openModal('create-person', {})
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-500">
        <p>Failed to load people: {error.message}</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Users className="w-8 h-8 text-primary-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">People</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCreatePerson} className="btn-primary">
            <Plus className="w-4 h-4" />
            <span>New Person</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="mb-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
            <input
              type="search"
              placeholder="Search people..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-10"
            />
          </div>
        </div>

        {filteredPeople.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <Users className="w-16 h-16 text-surface-300 dark:text-surface-700 mb-4" />
            <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">No people found</h3>
            <p className="text-surface-500 dark:text-surface-400">Start by analyzing faces in your photos</p>
            <button onClick={handleCreatePerson} className="btn-primary mt-4">
              <Plus className="w-4 h-4" />
              <span>Add Person Manually</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {filteredPeople.map((person) => (
              <div
                key={person.id}
                className={cn(
                  'card-hover cursor-pointer group',
                  selectedPerson?.id === person.id && 'ring-2 ring-primary-500'
                )}
                onClick={() => handlePersonClick(person)}
              >
                <div className="aspect-square relative overflow-hidden bg-surface-100 dark:bg-surface-800 rounded-lg">
                  {person.profile_face_id ? (
                    <div className="w-full h-full flex items-center justify-center">
                      <User className="w-12 h-12 text-surface-400" />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <User className="w-12 h-12 text-surface-400" />
                    </div>
                  )}
                  {person.is_favorite && (
                    <div className="absolute top-2 right-2">
                      <Heart className="w-5 h-5 fill-red-500 text-red-500" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="font-medium text-surface-900 dark:text-surface-100 truncate">{person.display_name || person.name}</h3>
                  <p className="text-sm text-surface-500 dark:text-surface-400">
                    {person.face_count} faces • {person.media_count} photos
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Person Detail Modal */}
      {showPersonDetail && selectedPerson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowPersonDetail(false)}>
          <div className="bg-white dark:bg-surface-900 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-surface-200 dark:border-surface-800">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-surface-100 dark:bg-surface-800 flex items-center justify-center">
                  <User className="w-8 h-8 text-surface-400" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">{selectedPerson.display_name || selectedPerson.name}</h2>
                  <p className="text-sm text-surface-500">{selectedPerson.face_count} faces • {selectedPerson.media_count} photos</p>
                </div>
              </div>
              <button onClick={() => setShowPersonDetail(false)} className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
              <p className="text-surface-500 text-center py-8">Person detail view - media gallery would go here</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
