import { Copy, Loader2, Filter, Trash2, Check, Eye, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { useMediaStore } from '@/stores/useMediaStore'
import { useUIStore } from '@/stores/useUIStore'
import { MediaGrid } from '@/components/media/MediaGrid'
import { DuplicateGroup, DuplicateMember, DuplicateType, DuplicateResolution } from '@/lib/tauri'
import { cn } from '@/lib/utils'
import { formatFileSize, formatRelativeTime } from '@/lib/utils'
import { useState } from 'react'

export function Duplicates() {
  const { addToast, openModal } = useUIStore()
  const { items, selectedIds, toggleSelection, clearSelection } = useMediaStore()
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [selectedGroup, setSelectedGroup] = useState<DuplicateGroup | null>(null)
  const [groupMembers, setGroupMembers] = useState<DuplicateMember[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // This would be connected to the actual duplicate detection API
  const duplicateTypes: DuplicateType[] = ['exact', 'visual', 'similar', 'different_resolution']

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Copy className="w-8 h-8 text-primary-500" />
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Duplicates</h1>
        </div>
        <div className="flex items-center gap-2">
          <select className="input py-1.5 text-sm" defaultValue="visual">
            {duplicateTypes.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
          </select>
          <button className="btn-secondary" disabled={isLoading}>
            <Filter className="w-4 h-4" />
            <span>Find Duplicates</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {groups.length === 0 ? (
          <div className="text-center py-12">
            <Copy className="w-16 h-16 text-surface-300 dark:text-surface-700 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">No duplicates found</h3>
            <p className="text-surface-500 dark:text-surface-400 mb-6">Run a duplicate scan to find similar photos and videos</p>
            <button className="btn-primary">
              <Filter className="w-4 h-4" />
              <span>Scan for Duplicates</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <DuplicateGroupCard
                key={group.id}
                group={group}
                onSelect={setSelectedGroup}
                isSelected={selectedGroup?.id === group.id}
              />
            ))}
          </div>
        )}
      </div>

      {selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setSelectedGroup(null)}>
          <div className="bg-white dark:bg-surface-900 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-surface-200 dark:border-surface-800">
              <h2 className="text-xl font-bold">Duplicate Group - {groupMembers.length} items</h2>
              <button onClick={() => setSelectedGroup(null)} className="p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
              <MediaGrid items={groupMembers.map(m => ({ ...m, id: m.media_id } as any))} />
              <div className="mt-4 flex justify-end gap-2">
                <button className="btn-secondary">Keep All</button>
                <button className="btn-primary">Resolve</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DuplicateGroupCard({ group, onSelect, isSelected }: { group: DuplicateGroup; onSelect: (g: DuplicateGroup) => void; isSelected: boolean }) {
  return (
    <div className={cn('card-hover cursor-pointer', isSelected && 'ring-2 ring-primary-500')}>
      <div className="aspect-video relative overflow-hidden bg-surface-100 dark:bg-surface-800 rounded-t-xl">
        <div className="w-full h-full flex items-center justify-center">
          <Copy className="w-12 h-12 text-surface-400" />
        </div>
        <div className="absolute top-2 left-2 flex gap-1">
          <span className="badge badge-primary text-xs capitalize">{group.group_type}</span>
          <span className="badge badge-gray text-xs">{Math.round(group.similarity_threshold * 100)}% match</span>
        </div>
      </div>
      <div className="p-3">
        <p className="font-medium text-surface-900 dark:text-surface-100">Reference item + {group.group_type} duplicates</p>
        <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">Click to review and resolve</p>
      </div>
    </div>
  )
}
