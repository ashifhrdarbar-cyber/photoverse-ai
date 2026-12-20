import { useMediaStore } from '@/stores/useMediaStore'
import { useUIStore } from '@/stores/useUIStore'
import { cn } from '@/lib/utils'
import { Image, Video, Play, Heart, MoreVertical, Check, ChevronLeft, ChevronRight, RotateCcw, Download, Trash2, Info, Share2 } from 'lucide-react'
import { formatFileSize, formatDuration, formatRelativeTime, getMediaType } from '@/lib/utils'
import { useState, useCallback, useEffect, useRef } from 'react'
import { MediaItem } from '@/lib/tauri'

interface MediaGridProps {
  items?: MediaItem[]
  className?: string
  onItemClick?: (item: MediaItem, index: number) => void
  onItemContextMenu?: (item: MediaItem, event: React.MouseEvent) => void
}

export function MediaGrid({
  items: propsItems,
  className,
  onItemClick,
  onItemContextMenu,
}: MediaGridProps) {
  const { items, selectedIds, viewMode, thumbnailSize, toggleSelection, selectRange, clearSelection } = useMediaStore()
  const { openViewer } = useUIStore()
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: MediaItem } | null>(null)
  const lastSelectedRef = useRef<string | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  const displayItems = propsItems ?? items

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault()
        break
      case 'ArrowLeft':
        e.preventDefault()
        break
      case 'ArrowDown':
        e.preventDefault()
        break
      case 'ArrowUp':
        e.preventDefault()
        break
      case 'Enter':
      case ' ':
        if (selectedIds.size === 1) {
          const item = displayItems.find((i) => i.id === Array.from(selectedIds)[0])
          if (item && onItemClick) onItemClick(item, displayItems.indexOf(item))
        }
        break
      case 'Escape':
        clearSelection()
        break
      case 'a':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
          displayItems.forEach((item) => toggleSelection(item.id))
        }
        break
    }
  }, [displayItems, selectedIds, toggleSelection, clearSelection, onItemClick])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const handleClick = (item: MediaItem, index: number, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      toggleSelection(item.id)
      lastSelectedRef.current = item.id
    } else if (e.shiftKey && lastSelectedRef.current) {
      e.preventDefault()
      selectRange(lastSelectedRef.current, item.id)
    } else {
      clearSelection()
      toggleSelection(item.id)
      lastSelectedRef.current = item.id
      if (onItemClick) onItemClick(item, index)
    }
  }

  const handleDoubleClick = (item: MediaItem, index: number) => {
    openViewer(item.id, displayItems.map((i) => i.id), index)
  }

  const handleContextMenu = (item: MediaItem, e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, item })
    if (!selectedIds.has(item.id)) {
      clearSelection()
      toggleSelection(item.id)
    }
  }

  useEffect(() => {
    function handleClickOutside() {
      setContextMenu(null)
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [])

  if (displayItems.length === 0) {
    return (
      <div className={cn('flex flex-col items-center justify-center h-full py-12 px-4 text-center', className)}>
        <Image className="w-16 h-16 text-surface-300 dark:text-surface-700 mb-4" aria-hidden="true" />
        <h3 className="text-lg font-medium text-surface-900 dark:text-surface-100 mb-2">No media found</h3>
        <p className="text-surface-500 dark:text-surface-400">Try adjusting your search or filters</p>
      </div>
    )
  }

  const renderGridItem = (item: MediaItem, index: number) => {
    const isSelected = selectedIds.has(item.id)
    const isVideo = getMediaType(item.file_name) === 'video'
    const mediaType = item.media_type || getMediaType(item.file_name)

    return (
      <div
        key={item.id}
        className={cn(
          'thumbnail group relative cursor-pointer select-none transition-all duration-200',
          isSelected && 'ring-2 ring-primary-500 ring-offset-2 ring-offset-white dark:ring-offset-surface-900',
          viewMode === 'list' && 'aspect-auto rounded-lg'
        )}
        onClick={(e) => handleClick(item, index, e)}
        onDoubleClick={(e) => { e.preventDefault(); handleDoubleClick(item, index) }}
        onContextMenu={(e) => handleContextMenu(item, e)}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleClick(item, index, e as unknown as React.MouseEvent)
          }
        }}
        role="button"
        aria-label={`${item.file_name}, ${mediaType}, ${formatFileSize(item.file_size ?? 0)}, ${item.taken_at ? formatRelativeTime(item.taken_at) : 'Unknown date'}`}
        aria-selected={isSelected}
      >
        <div className="relative aspect-square overflow-hidden bg-surface-100 dark:bg-surface-800 rounded-lg">
          {item.thumbnail_path ? (
            <img
              src={`file://${item.thumbnail_path}`}
              alt=""
              className="thumbnail-img"
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
          ) : (
            <div className="flex items-center justify-center h-full w-full bg-surface-100 dark:bg-surface-800">
              {mediaType === 'video' ? (
                <Video className="w-12 h-12 text-surface-400" />
              ) : (
                <Image className="w-12 h-12 text-surface-400" />
              )}
            </div>
          )}

          <div className="absolute top-2 left-2 z-10">
            <button
              onClick={(e) => { e.stopPropagation(); toggleSelection(item.id) }}
              className={cn(
                'w-6 h-6 rounded-full flex items-center justify-center transition-all',
                isSelected
                  ? 'bg-primary-500 text-white border-primary-500'
                  : 'bg-black/50 text-white border-white/50 hover:bg-black/70'
              )}
              aria-label={isSelected ? 'Deselect' : 'Select'}
              aria-pressed={isSelected}
            >
              {isSelected && <Check className="w-4 h-4" />}
            </button>
          </div>

          {isVideo && (
            <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
              <Play className="w-3 h-3" />
              <span>{formatDuration(item.duration || 0)}</span>
            </div>
          )}

          {item.is_favorite && (
            <div className="absolute top-2 right-2">
              <button
                onClick={(e) => { e.stopPropagation() }}
                className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                aria-label="Remove from favorites"
              >
                <Heart className="w-4 h-4 fill-current" />
              </button>
            </div>
          )}

          {hoveredId === item.id && (
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between p-2 bg-gradient-to-t from-black/80 to-transparent rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="flex gap-1">
                <button className="p-1.5 bg-white/90 dark:bg-surface-900/90 rounded hover:bg-white dark:hover:bg-surface-800 transition-colors" aria-label="Rotate">
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button className="p-1.5 bg-white/90 dark:bg-surface-900/90 rounded hover:bg-white dark:hover:bg-surface-800 transition-colors" aria-label="Download">
                  <Download className="w-4 h-4" />
                </button>
                <button className="p-1.5 bg-white/90 dark:bg-surface-900/90 rounded hover:bg-white dark:hover:bg-surface-800 transition-colors" aria-label="Share">
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
              <button className="p-1.5 bg-white/90 dark:bg-surface-900/90 rounded hover:bg-white dark:hover:bg-surface-800 transition-colors" aria-label="More options">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {viewMode === 'list' && (
          <div className="flex-1 min-w-0 p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-surface-900 dark:text-surface-100 truncate">{item.file_name}</p>
              <p className="text-sm text-surface-500 dark:text-surface-400 truncate">
                {formatFileSize(item.file_size ?? 0)} • {item.taken_at || item.created_at ? formatRelativeTime(item.taken_at ?? item.created_at ?? '') : 'Unknown date'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {item.is_favorite && <Heart className="w-5 h-5 fill-red-500 text-red-500" />}
              {isVideo && <Video className="w-5 h-5 text-surface-400" />}
            </div>
          </div>
        )}
      </div>
    )
  }

  if (viewMode === 'list') {
    return (
      <div className={cn('w-full', className)} role="list" aria-label="Media list">
        {displayItems.map((item, index) => renderGridItem(item, index))}
      </div>
    )
  }

  return (
    <div
      ref={gridRef}
      className={cn(
        'grid gap-3',
        viewMode === 'masonry'
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
          : `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5`,
        className
      )}
      role="list"
      aria-label="Media grid"
      style={{
        gridTemplateColumns: viewMode === 'masonry'
          ? 'repeat(auto-fill, minmax(200px, 1fr))'
          : `repeat(auto-fill, minmax(${thumbnailSize}px, 1fr))`,
      }}
    >
      {displayItems.map((item, index) => renderGridItem(item, index))}
    </div>
  )
}
