import { useViewer } from './ViewerProvider'
import { useMediaStore } from '@/stores/useMediaStore'
import { X, ChevronLeft, ChevronRight, RotateCw, Download, Heart, Share2, Info, MoreHorizontal, ZoomIn, ZoomOut, Expand } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState, useEffect, useCallback, useRef } from 'react'
import { MediaItem } from '@/lib/tauri'
import { getMediaType, formatFileSize, formatDateTime } from '@/lib/utils'

export function Viewer() {
  const { isOpen, mediaId, index, items, close, navigate, setIndex } = useViewer()
  const { items: storeItems } = useMediaStore()
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [showInfo, setShowInfo] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [currentItem, setCurrentItem] = useState<MediaItem | null>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (isOpen && mediaId) {
      const item = [...storeItems, ...items
        .map(id => storeItems.find(i => i.id === id))
        .filter((candidate): candidate is MediaItem => candidate !== undefined)]
        .find(candidate => candidate.id === mediaId)
      setCurrentItem(item || null)
      setScale(1)
      setPosition({ x: 0, y: 0 })
    } else {
      setCurrentItem(null)
    }
  }, [isOpen, mediaId, index, items, storeItems])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!isOpen) return

      switch (e.key) {
        case 'Escape':
          close()
          break
        case 'ArrowLeft':
          navigate('prev')
          break
        case 'ArrowRight':
          navigate('next')
          break
        case ' ':
          if (currentItem && getMediaType(currentItem.file_name) === 'video') {
            e.preventDefault()
            const video = videoRef.current
            if (video) {
              if (video.paused) void video.play()
              else video.pause()
            }
          }
          break
        case 'ArrowUp':
          e.preventDefault()
          setScale(s => Math.min(s * 1.1, 5))
          break
        case 'ArrowDown':
          e.preventDefault()
          setScale(s => Math.max(s / 1.1, 0.1))
          break
        case '0':
          setScale(1)
          setPosition({ x: 0, y: 0 })
          break
        case 'i':
          setShowInfo(!showInfo)
          break
        case 'f':
          toggleFullscreen()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, close, navigate, currentItem, showInfo])

  useEffect(() => {
    if (!isOpen) return

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        setScale(s => Math.max(0.1, Math.min(5, s * (e.deltaY > 0 ? 0.9 : 1.1))))
      }
    }

    containerRef.current?.addEventListener('wheel', handleWheel, { passive: false })
    return () => containerRef.current?.removeEventListener('wheel', handleWheel)
  }, [isOpen])

  useEffect(() => {
    if (showControls) {
      controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000)
    }
    return () => clearTimeout(controlsTimeoutRef.current)
  }, [showControls, isOpen])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !imageRef.current) return

    const dx = e.clientX - dragStart.x
    const dy = e.clientY - dragStart.y

    setPosition(prev => ({
      x: prev.x + dx,
      y: prev.y + dy,
    }))

    setDragStart({ x: e.clientX, y: e.clientY })
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove as any)
      window.addEventListener('mouseup', handleMouseUp)
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove as any)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }

  const handleImageLoad = () => {
    setScale(1)
    setPosition({ x: 0, y: 0 })
  }

  if (!isOpen || !currentItem) return null

  const isVideo = getMediaType(currentItem.file_name) === 'video'
  const canNavigatePrev = index > 0
  const canNavigateNext = index < items.length - 1

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${currentItem.file_name}`}
      onMouseMove={() => setShowControls(true)}
      onClick={() => setShowControls(!showControls)}
    >
      {/* Background overlay */}
      <div className="absolute inset-0 bg-black/90" onClick={close} />

      {/* Media container */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden p-4">
        {isVideo ? (
          <video
            ref={videoRef}
            src={`file://${currentItem.file_path}`}
            controls
            autoPlay
            className="max-w-full max-h-full"
            onKeyDown={(e) => e.stopPropagation()}
          />
        ) : (
          <div
            className={cn('transition-transform duration-100', isDragging && 'cursor-grabbing')}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transformOrigin: 'center center',
            }}
            onMouseDown={(e) => {
              if (e.button === 0) {
                setIsDragging(true)
                setDragStart({ x: e.clientX, y: e.clientY })
              }
            }}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onDoubleClick={() => {
              setScale(s => (s === 1 ? 2 : 1))
              if (scale === 1) setPosition({ x: 0, y: 0 })
            }}
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault()
                setScale(s => Math.max(0.1, Math.min(5, s * (e.deltaY > 0 ? 0.9 : 1.1))))
              }
            }}
          >
            <img
              ref={imageRef}
              src={`file://${currentItem.thumbnail_path || currentItem.file_path}`}
              alt={currentItem.file_name}
              onLoad={handleImageLoad}
              style={{ maxWidth: '90vw', maxHeight: '90vh' }}
            />
          </div>
        )}

        {/* Navigation arrows */}
        {items.length > 1 && (
          <>
            <button
              disabled={!canNavigatePrev}
              className={cn(
                'absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors',
                !canNavigatePrev && 'opacity-30 cursor-not-allowed'
              )}
              aria-label="Previous"
              onClick={(e) => { e.stopPropagation(); navigate('prev') }}
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              disabled={!canNavigateNext}
              className={cn(
                'absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors',
                !canNavigateNext && 'opacity-30 cursor-not-allowed'
              )}
              aria-label="Next"
              onClick={(e) => { e.stopPropagation(); navigate('next') }}
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Zoom controls */}
        {!isVideo && showControls && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/50 backdrop-blur-sm rounded-full px-3 py-1">
            <button onClick={() => setScale(s => Math.max(0.1, s / 1.2))} className="p-1 text-white hover:text-primary-400" aria-label="Zoom out">
              <ZoomOut className="w-5 h-5" />
            </button>
            <span className="text-white text-sm font-mono px-2">{Math.round(scale * 100)}%</span>
            <button onClick={() => setScale(s => Math.min(5, s * 1.2))} className="p-1 text-white hover:text-primary-400" aria-label="Zoom in">
              <ZoomIn className="w-5 h-5" />
            </button>
            <button onClick={() => { setScale(1); setPosition({ x: 0, y: 0 }) }} className="p-1 text-white hover:text-primary-400" aria-label="Reset zoom">
              <Expand className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Top bar */}
      <div className={cn('absolute top-0 left-0 right-0 p-4 flex items-center justify-between transition-opacity', showControls ? 'opacity-100' : 'opacity-0 pointer-events-none')}>
        <div className="flex items-center gap-2">
          <h2 className="text-white font-medium truncate max-w-xs">{currentItem.file_name}</h2>
          <span className="text-white/60 text-sm">{index + 1} / {items.length}</span>
        </div>
        <div className="flex items-center gap-2">
          {!isVideo && (
            <>
              <button onClick={() => setShowInfo(!showInfo)} className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Info">
                <Info className="w-5 h-5" />
              </button>
              <button onClick={toggleFullscreen} className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Fullscreen">
                <Expand className="w-5 h-5" />
              </button>
            </>
          )}
          <button onClick={close} className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom controls */}
      <div className={cn('absolute bottom-0 left-0 right-0 p-4 flex items-center justify-between transition-opacity', showControls ? 'opacity-100' : 'opacity-0 pointer-events-none')}>
        <div className="flex items-center gap-2">
          {currentItem.is_favorite ? (
            <button className="p-2 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors" aria-label="Remove from favorites">
              <Heart className="w-5 h-5 fill-current" />
            </button>
          ) : (
            <button className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Add to favorites">
              <Heart className="w-5 h-5" />
            </button>
          )}
          <button className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Share">
            <Share2 className="w-5 h-5" />
          </button>
          <button className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Download">
            <Download className="w-5 h-5" />
          </button>
          {!isVideo && (
            <button className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="Rotate">
              <RotateCw className="w-5 h-5" />
            </button>
          )}
          <button className="p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors" aria-label="More options">
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>

        {showInfo && (
          <div className="absolute bottom-full left-0 right-0 mb-4 p-4 bg-black/90 backdrop-blur-sm rounded-t-xl border-t border-white/10 max-h-64 overflow-y-auto">
            <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto">
              <div>
                <p className="text-white/60 text-sm">File Name</p>
                <p className="text-white font-medium">{currentItem.file_name}</p>
              </div>
              {currentItem.file_size !== undefined && (
              <div>
                <p className="text-white/60 text-sm">File Size</p>
                <p className="text-white font-medium">{formatFileSize(currentItem.file_size)}</p>
              </div>
              )}
              <div>
                <p className="text-white/60 text-sm">Dimensions</p>
                <p className="text-white font-medium">{currentItem.width} × {currentItem.height}</p>
              </div>
              <div>
                <p className="text-white/60 text-sm">Type</p>
                <p className="text-white font-medium">{isVideo ? 'Video' : 'Image'}</p>
              </div>
              {currentItem.taken_at && (
                <div>
                  <p className="text-white/60 text-sm">Date Taken</p>
                  <p className="text-white font-medium">{formatDateTime(currentItem.taken_at)}</p>
                </div>
              )}
              {(currentItem.camera_make || currentItem.camera_model) && (
                <div>
                  <p className="text-white/60 text-sm">Camera</p>
                  <p className="text-white font-medium">{currentItem.camera_make} {currentItem.camera_model || ''}</p>
                </div>
              )}
              {currentItem.is_favorite && (
                <div className="col-span-2">
                  <p className="text-white/60 text-sm">❤️ Favorite</p>
                </div>
              )}
              {currentItem.is_offline && (
                <div className="col-span-2">
                  <p className="text-white/60 text-sm">⚠️ Offline (drive not connected)</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Thumbnail strip for navigation */}
        {items.length > 1 && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex gap-1 p-2 bg-black/50 backdrop-blur-sm rounded-lg max-w-[80vw] overflow-x-auto">
            {items.map((id, i) => {
              const item = storeItems.find(m => m.id === id)
              if (!item) return null
              return (
                <button
                  key={id}
                  onClick={() => setIndex(i)}
                  className={cn(
                    'w-16 h-16 flex-shrink-0 rounded overflow-hidden relative transition-all',
                    i === index && 'ring-2 ring-primary-500'
                  )}
                  aria-label={`Go to ${item.file_name}`}
                  aria-current={i === index ? 'true' : 'false'}
                >
                  {item.thumbnail_path && (
                    <img src={`file://${item.thumbnail_path}`} alt="" className="w-full h-full object-cover" />
                  )}
                  {i === index && <div className="absolute inset-0 bg-primary-500/30" />}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
