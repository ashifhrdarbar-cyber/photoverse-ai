import { Search, Filter, Grid, List, Layout, Sun, Moon, Monitor, ChevronDown, Plus, MoreHorizontal, Download, Upload, RotateCcw, Heart, Share2, Trash2, Info, Zap, Square, Image, Video } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/useUIStore'
import { useMediaStore } from '@/stores/useMediaStore'
import { useState, useRef, useEffect } from 'react'

interface HeaderProps {
  onMenuClick: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const { theme, setTheme, addToast } = useUIStore()
  const { viewMode, setViewMode, thumbnailSize, setThumbnailSize, selectedIds, clearSelection } = useMediaStore()
  const [showViewOptions, setShowViewOptions] = useState(false)
  const [showSortOptions, setShowSortOptions] = useState(false)
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const viewOptionsRef = useRef<HTMLDivElement>(null)
  const sortOptionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (viewOptionsRef.current && !viewOptionsRef.current.contains(event.target as Node)) {
        setShowViewOptions(false)
      }
      if (sortOptionsRef.current && !sortOptionsRef.current.contains(event.target as Node)) {
        setShowSortOptions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleThumbnailSizeChange = (size: number) => {
    setThumbnailSize(size)
    addToast(`Thumbnail size set to ${size}px`, 'info', 2000)
  }

  return (
    <header className="toolbar sticky top-0 z-30">
      <div className="flex-1 flex items-center gap-2">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
          aria-label="Open menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div className="relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search photos, videos, people, places..."
            className="input pl-10 w-64 sm:w-80 md:w-96"
            aria-label="Search"
          />
        </div>
      </div>

      <div className="toolbar-divider hidden sm:block" />

      <div className="flex items-center gap-1">
        {/* View mode buttons */}
        <div className="flex items-center border border-surface-300 dark:border-surface-700 rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode('grid')}
            className={cn('p-2 transition-colors', viewMode === 'grid' ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300' : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
          >
            <Grid className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn('p-2 transition-colors', viewMode === 'list' ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300' : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
          >
            <List className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode('masonry')}
            className={cn('p-2 transition-colors', viewMode === 'masonry' ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300' : 'text-surface-500 hover:text-surface-700 dark:hover:text-surface-300')}
            aria-label="Masonry view"
            aria-pressed={viewMode === 'masonry'}
          >
            <Layout className="w-5 h-5" />
          </button>
        </div>

        {/* Thumbnail size */}
        <div className="relative" ref={viewOptionsRef}>
          <button
            onClick={() => setShowViewOptions(!showViewOptions)}
            className="btn-secondary gap-1"
            aria-label="Thumbnail size"
            aria-expanded={showViewOptions}
            aria-haspopup="menu"
          >
            <Square className="w-4 h-4" />
            <span className="hidden sm:inline">{thumbnailSize}px</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {showViewOptions && (
            <div className="absolute right-0 top-full mt-1 p-2 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-lg min-w-[160px] animate-scale-in z-20">
              <p className="px-2 py-1 text-xs font-medium text-surface-500 dark:text-surface-400">Thumbnail Size</p>
              {[128, 192, 256, 320, 384, 512].map((size) => (
                <button
                  key={size}
                  onClick={() => handleThumbnailSizeChange(size)}
                  className={cn(
                    'w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded transition-colors',
                    thumbnailSize === size ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300' : 'text-surface-700 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800'
                  )}
                >
                  <Square className={cn('w-4 h-4', thumbnailSize === size ? 'text-primary-500' : 'text-surface-400')} />
                  <span>{size}px</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sort */}
        <div className="relative" ref={sortOptionsRef}>
          <button
            onClick={() => setShowSortOptions(!showSortOptions)}
            className="btn-secondary gap-1"
            aria-label="Sort options"
            aria-expanded={showSortOptions}
            aria-haspopup="menu"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
            <span className="hidden sm:inline">Sort</span>
            <ChevronDown className="w-4 h-4" />
          </button>

          {showSortOptions && (
            <div className="absolute right-0 top-full mt-1 p-2 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-lg min-w-[180px] animate-scale-in z-20">
              <p className="px-2 py-1 text-xs font-medium text-surface-500 dark:text-surface-400">Sort By</p>
              {[
                { key: 'date_taken', label: 'Date Taken' },
                { key: 'date_added', label: 'Date Added' },
                { key: 'date_modified', label: 'Date Modified' },
                { key: 'file_name', label: 'File Name' },
                { key: 'file_size', label: 'File Size' },
                { key: 'rating', label: 'Rating' },
              ].map((option) => (
                <button
                  key={option.key}
                  className="w-full px-2 py-1.5 text-sm rounded transition-colors text-surface-700 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800"
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filter */}
        <button className="btn-secondary" aria-label="Filters">
          <Filter className="w-4 h-4" />
          <span className="hidden sm:inline">Filters</span>
        </button>
      </div>

      <div className="toolbar-divider hidden sm:block" />

      <div className="flex items-center gap-1 ml-auto">
        {/* Selection info */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-primary-50 dark:bg-primary-900/30 rounded-lg border border-primary-200 dark:border-primary-800">
            <span className="text-sm font-medium text-primary-700 dark:text-primary-300">
              {selectedIds.size} selected
            </span>
            <button
              onClick={clearSelection}
              className="p-1 rounded hover:bg-primary-100 dark:hover:bg-primary-800 transition-colors"
              aria-label="Clear selection"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button className="btn-secondary" aria-label="Import media" title="Import">
            <Upload className="w-4 h-4" />
          </button>
          <button className="btn-secondary" aria-label="Export selected" title="Export">
            <Download className="w-4 h-4" />
          </button>
          <button className="btn-secondary" aria-label="Create album" title="Create Album">
            <Plus className="w-4 h-4" />
          </button>
          <button className="btn-secondary" aria-label="Creative Studio" title="Creative Studio">
            <Zap className="w-4 h-4" />
          </button>
        </div>

        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="btn-secondary"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  )
}
