import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAlbums, createAlbum, deleteAlbum, Album, AlbumType } from '@/lib/tauri'
import { Loader2, FolderKanban, Plus, MoreHorizontal, Trash2, Edit2, Image, Users, MapPin, Calendar, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/useUIStore'
import { formatRelativeTime } from '@/lib/utils'

const albumTypeIcons: Record<AlbumType, typeof Image> = {
  manual: FolderKanban,
  smart: Zap,
  person: Users,
  place: MapPin,
  event: Calendar,
  travel: MapPin,
  camera: Image,
  date: Calendar,
  favorite: Image,
  shared: Users,
}

export function Albums() {
  const { addToast, openModal } = useUIStore()
  const queryClient = useQueryClient()
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [newAlbumName, setNewAlbumName] = useState('')
  const [newAlbumType, setNewAlbumType] = useState<AlbumType>('manual')

  const { data: albums, isLoading, error } = useQuery({
    queryKey: ['albums'],
    queryFn: () => getAlbums(),
  })

  const createMutation = useMutation({
    mutationFn: (album: { name: string; type: AlbumType }) => createAlbum(album.name, '', album.type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['albums'] })
      addToast('Album created', 'success')
      setShowCreateDialog(false)
      setNewAlbumName('')
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAlbum(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['albums'] })
      addToast('Album deleted', 'success')
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  })

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (newAlbumName.trim()) {
      createMutation.mutate({ name: newAlbumName.trim(), type: newAlbumType })
    }
  }

  if (isLoading) {
    return <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 text-primary-500 animate-spin" /></div>
  }

  if (error) {
    return <div className="flex items-center justify-center h-full text-red-500"><p>Failed to load albums: {error.message}</p></div>
  }

  const systemAlbums = albums?.filter(a => a.is_system) || []
  const userAlbums = albums?.filter(a => !a.is_system) || []

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <FolderKanban className="w-8 h-8 text-primary-500" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Albums</h1>
        </div>
        <button onClick={() => setShowCreateDialog(true)} className="btn-primary">
          <Plus className="w-4 h-4" />
          <span>New Album</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        {systemAlbums.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-3 px-1">System Albums</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {systemAlbums.map((album) => (
                <AlbumCard key={album.id} album={album} onDelete={() => {}} canDelete={false} />
              ))}
            </div>
          </div>
        )}

        {userAlbums.length > 0 ? (
          <>
            <h2 className="text-sm font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider mb-3 px-1">My Albums</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {userAlbums.map((album) => (
                <AlbumCard key={album.id} album={album} onDelete={() => deleteMutation.mutate(album.id)} canDelete />
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-12">
            <FolderKanban className="w-16 h-16 text-surface-300 dark:text-surface-700 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">No albums yet</h3>
            <p className="text-surface-500 dark:text-surface-400 mb-6">Create your first album to organize your photos</p>
            <button onClick={() => setShowCreateDialog(true)} className="btn-primary">
              <Plus className="w-4 h-4" />
              <span>Create Album</span>
            </button>
          </div>
        )}
      </div>

      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowCreateDialog(false)}>
          <div className="bg-white dark:bg-surface-900 rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleCreate} className="p-6">
              <h2 className="text-xl font-bold mb-4">Create Album</h2>
              <div className="mb-4">
                <label className="label">Album Name</label>
                <input
                  type="text"
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  className="input"
                  placeholder="My Vacation Album"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="label">Album Type</label>
                <select value={newAlbumType} onChange={(e) => setNewAlbumType(e.target.value as AlbumType)} className="input">
                  <option value="manual">Manual</option>
                  <option value="smart">Smart Album</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreateDialog(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="btn-primary">
                  {createMutation.isPending ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function AlbumCard({ album, onDelete, canDelete = true }: { album: Album; onDelete: () => void; canDelete?: boolean }) {
  const Icon = albumTypeIcons[album.album_type] || FolderKanban

  return (
    <div className="card-hover group cursor-pointer">
      <div className="aspect-square relative overflow-hidden bg-surface-100 dark:bg-surface-800 rounded-t-xl">
        <div className="w-full h-full flex items-center justify-center">
          <Icon className="w-12 h-12 text-surface-400" />
        </div>
        {album.is_system && (
          <div className="absolute top-2 left-2">
            <span className="badge badge-gray text-xs">System</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="font-medium text-surface-900 dark:text-surface-100 truncate">{album.name}</h3>
        <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">{album.album_type} album</p>
        {canDelete && (
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={onDelete} className="p-1.5 bg-red-500/90 text-white rounded hover:bg-red-600" aria-label="Delete album">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
