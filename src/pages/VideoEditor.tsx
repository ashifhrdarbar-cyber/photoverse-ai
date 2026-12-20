import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMediaStore } from '@/stores/useMediaStore'
import { useUIStore } from '@/stores/useUIStore'
import { invoke } from '@/lib/tauri'
import { VideoProject, AspectRatio, getMediaItems } from '@/lib/tauri'
import { Plus, Trash2, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Settings, Save, X, ChevronLeft, ChevronRight, Scissors, Layers, Music, Type, Image, Loader2 } from 'lucide-react'

interface TimelineClip {
  id: string
  mediaId: string
  name: string
  startTime: number
  duration: number
  trimStart: number
  trimEnd: number
  track: number
  type: 'video' | 'image' | 'audio' | 'text' | 'transition'
  volume: number
  opacity: number
  textContent?: string
  textStyle?: TextStyle
}

interface TextStyle {
  fontSize: number
  fontFamily: string
  color: string
  backgroundColor: string
  alignment: 'left' | 'center' | 'right'
  position: { x: number; y: number }
}

const DEFAULT_TEXT_STYLE: TextStyle = {
  fontSize: 48,
  fontFamily: 'Inter, sans-serif',
  color: '#ffffff',
  backgroundColor: 'rgba(0,0,0,0.5)',
  alignment: 'center',
  position: { x: 50, y: 80 }
}

const ASPECT_RATIOS: { value: AspectRatio; label: string; width: number; height: number }[] = [
  { value: 'Ratio9x16', label: '9:16 (Reels/Shorts/TikTok)', width: 1080, height: 1920 },
  { value: 'Ratio16x9', label: '16:9 (YouTube/Standard)', width: 1920, height: 1080 },
  { value: 'Ratio1x1', label: '1:1 (Instagram Feed)', width: 1080, height: 1080 },
  { value: 'Ratio4x5', label: '4:5 (Instagram Portrait)', width: 1080, height: 1350 },
  { value: 'Ratio4x3', label: '4:3 (Classic)', width: 1440, height: 1080 },
]

export function VideoEditor() {
  const navigate = useNavigate()
  const { projectId } = useParams<{ projectId?: string }>()
  const { theme } = useUIStore()
  const { items: mediaItems, setItems } = useMediaStore()

  const [project, setProject] = useState<VideoProject | null>(null)
  const [clips, setClips] = useState<TimelineClip[]>([])
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [playheadPosition, setPlayheadPosition] = useState(0)
  const [totalDuration, setTotalDuration] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(50)
  const [currentTime, setCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)
  const [showMediaPicker, setShowMediaPicker] = useState(false)
  const [showTextEditor, setShowTextEditor] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [showProjectSettings, setShowProjectSettings] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tracks, setTracks] = useState<number>(3)
  const [snapToGrid, setSnapToGrid] = useState(true)

  const videoRef = useRef<HTMLVideoElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const animationFrameRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    const loadProject = async () => {
      try {
        setIsLoading(true)
        if (projectId) {
          const projects = await invoke<VideoProject[]>('get_video_projects')
          const found = projects.find(p => p.id === projectId)
          if (found) {
            setProject(found)
            if (found.timeline_data) {
              try {
                const parsed = JSON.parse(found.timeline_data)
                setClips(parsed.clips || [])
                setTracks(parsed.tracks || 3)
                const maxEnd = Math.max(...parsed.clips.map((c: TimelineClip) => c.startTime + c.duration), 0)
                setTotalDuration(maxEnd || found.duration || 60)
                setVideoDuration(maxEnd || found.duration || 60)
              } catch {
                setTotalDuration(found.duration || 60)
                setVideoDuration(found.duration || 60)
              }
            } else {
              setTotalDuration(found.duration || 60)
              setVideoDuration(found.duration || 60)
            }
          }
        } else {
          const aspectRatio = 'Ratio9x16' as AspectRatio
          const newProject = await invoke<VideoProject>('create_video_project', {
            name: 'Untitled Project',
            aspect_ratio: aspectRatio,
          })
          setProject(newProject)
          navigate(`/video-editor/${newProject.id}`, { replace: true })
        }
      } catch (err) {
        setError('Failed to load project')
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }
    loadProject()
  }, [projectId, navigate])

  useEffect(() => {
    let active = true
    void getMediaItems({ media_types: ['video', 'image'], limit: 200 })
      .then(media => { if (active) setItems(media) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Failed to load media') })
    return () => { active = false }
  }, [setItems])

  const saveProject = useCallback(async () => {
    if (!project) return
    try {
      const timelineData = JSON.stringify({ clips, tracks })
      await invoke('update_video_project', {
        id: project.id,
        timeline_data: timelineData,
        duration: totalDuration,
      })
      setProject({ ...project, timeline_data: timelineData, duration: totalDuration, updated_at: new Date().toISOString() })
    } catch (err) {
      console.error('Failed to save project:', err)
    }
  }, [project, clips, tracks, totalDuration])

  useEffect(() => {
    const interval = setInterval(() => {
      if (project && clips.length > 0) saveProject()
    }, 30000)
    return () => clearInterval(interval)
  }, [project, clips, saveProject])

  const togglePlay = () => {
    if (!videoRef.current) return
    if (isPlaying) {
      videoRef.current.pause()
      if (animationFrameRef.current !== undefined) cancelAnimationFrame(animationFrameRef.current)
      setIsPlaying(false)
    } else {
      videoRef.current.currentTime = playheadPosition
      videoRef.current.play()
      setIsPlaying(true)
      animatePlayhead()
    }
  }

  const animatePlayhead = () => {
    if (!videoRef.current || !isPlaying) return
    const current = videoRef.current.currentTime
    setPlayheadPosition(current)
    setCurrentTime(current)
    if (current >= videoDuration || videoRef.current.ended) {
      videoRef.current.pause()
      setIsPlaying(false)
      setPlayheadPosition(0)
      videoRef.current.currentTime = 0
      return
    }
    animationFrameRef.current = requestAnimationFrame(animatePlayhead)
  }

  const seekTo = (time: number) => {
    setPlayheadPosition(Math.max(0, Math.min(time, videoDuration)))
    if (videoRef.current) videoRef.current.currentTime = Math.max(0, Math.min(time, videoDuration))
  }

  const skipBackward = () => seekTo(Math.max(0, playheadPosition - 5))
  const skipForward = () => seekTo(Math.min(videoDuration, playheadPosition + 5))

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return
    const rect = timelineRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const time = (x / zoomLevel)
    seekTo(time)
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    const ms = Math.floor((seconds % 1) * 100)
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`
  }

  const addClipToTimeline = (mediaId: string, track: number = 0) => {
    const media = mediaItems.find(m => m.id === mediaId)
    if (!media) return
    const duration = media.duration || (media.media_type.toLowerCase() === 'image' ? 5 : 10)
    const startTime = clips.filter(c => c.track === track).reduce((max, c) => Math.max(max, c.startTime + c.duration), 0)
    const newClip: TimelineClip = {
      id: crypto.randomUUID(),
      mediaId,
      name: media.file_name,
      startTime,
      duration,
      trimStart: 0,
      trimEnd: duration,
      track,
      type: media.media_type.toLowerCase() === 'video' ? 'video' : 'image',
      volume: 1,
      opacity: 1,
    }
    setClips(prev => [...prev, newClip])
    const newTotal = Math.max(totalDuration, startTime + duration)
    setTotalDuration(newTotal)
    setVideoDuration(newTotal)
  }

  const removeClip = (clipId: string) => {
    setClips(prev => prev.filter(c => c.id !== clipId))
    if (selectedClipId === clipId) setSelectedClipId(null)
  }

  const duplicateClip = (clipId: string) => {
    const clip = clips.find(c => c.id === clipId)
    if (!clip) return
    const newClip: TimelineClip = { ...clip, id: crypto.randomUUID(), startTime: clip.startTime + clip.duration }
    setClips(prev => [...prev, newClip])
  }

  const splitClip = (clipId: string, splitTime: number) => {
    const clip = clips.find(c => c.id === clipId)
    if (!clip) return
    const relativeTime = splitTime - clip.startTime
    if (relativeTime <= 0 || relativeTime >= clip.duration) return
    const firstPart: TimelineClip = { ...clip, id: crypto.randomUUID(), duration: relativeTime, trimEnd: clip.trimStart + relativeTime }
    const secondPart: TimelineClip = { ...clip, id: crypto.randomUUID(), startTime: clip.startTime + relativeTime, duration: clip.duration - relativeTime, trimStart: clip.trimStart + relativeTime }
    setClips(prev => prev.filter(c => c.id !== clipId).concat([firstPart, secondPart]))
  }

  const updateClip = (clipId: string, updates: Partial<TimelineClip>) => {
    setClips(prev => prev.map(c => c.id === clipId ? { ...c, ...updates } : c))
  }

  const addTextOverlay = () => {
    const newClip: TimelineClip = {
      id: crypto.randomUUID(),
      mediaId: '',
      name: 'Text Overlay',
      startTime: playheadPosition,
      duration: 5,
      trimStart: 0,
      trimEnd: 5,
      track: tracks - 1,
      type: 'text',
      volume: 1,
      opacity: 1,
      textContent: 'Your text here',
      textStyle: DEFAULT_TEXT_STYLE,
    }
    setClips(prev => [...prev, newClip])
    setSelectedClipId(newClip.id)
    setShowTextEditor(true)
  }

  const handleExport = async (outputPath: string, quality: string) => {
    if (!project) return
    try {
      await invoke('export_video', { project_id: project.id, output_path: outputPath, quality })
      alert('Export completed!')
      setShowExportModal(false)
    } catch (err) {
      console.error('Export failed:', err)
      alert('Export failed')
    }
  }

  if (isLoading) return <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
  if (error) return <div className="flex items-center justify-center h-full text-red-500">{error}</div>

  const aspectRatio = ASPECT_RATIOS.find(a => a.value === project?.aspect_ratio) || ASPECT_RATIOS[0]
  const selectedClip = clips.find(c => c.id === selectedClipId)

  return (
    <div className="h-full flex flex-col bg-background">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-accent rounded-lg transition-colors" title="Back"><ChevronLeft className="w-5 h-5" /></button>
          <h1 className="text-lg font-semibold">{project?.name || 'New Project'}</h1>
          <select value={aspectRatio.value} onChange={(e) => setProject(p => p ? { ...p, aspect_ratio: e.target.value as AspectRatio } : null)} className="px-2 py-1 text-sm border border-border rounded bg-background">
            {ASPECT_RATIOS.map(ar => <option key={ar.value} value={ar.value}>{ar.label}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowProjectSettings(true)} className="p-2 hover:bg-accent rounded-lg transition-colors" title="Project Settings"><Settings className="w-5 h-5" /></button>
          <button onClick={saveProject} className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"><Save className="w-4 h-4 mr-1" /> Save</button>
          <button onClick={() => setShowExportModal(true)} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">Export</button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-72 border-r border-border bg-card flex flex-col overflow-hidden">
          <div className="p-3 border-b border-border"><h3 className="font-medium text-sm uppercase tracking-wider text-muted-foreground">Media</h3></div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="space-y-2">
              {mediaItems.filter(m => ['video', 'image'].includes(m.media_type.toLowerCase())).map(media => (
                <div key={media.id} className="flex items-center gap-3 p-2 hover:bg-accent rounded-lg cursor-pointer transition-colors" onClick={() => addClipToTimeline(media.id)}>
                  <div className="w-16 h-10 bg-muted rounded overflow-hidden flex-shrink-0 relative">
                    {media.thumbnail_path && <img src={`file://${media.thumbnail_path}`} alt={media.file_name} className="w-full h-full object-cover" />}
                    {media.media_type.toLowerCase() === 'video' && <span className="absolute bottom-0 right-0 bg-black/70 text-white text-xs px-1">{formatTime(media.duration || 0)}</span>}
                  </div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium truncate">{media.file_name}</p><p className="text-xs text-muted-foreground">{media.media_type} • {media.width}x{media.height}</p></div>
                  <Plus className="w-4 h-4 text-muted-foreground" />
                </div>
              ))}
              {mediaItems.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No media found. Scan your drives first.</p>}
            </div>
          </div>
          <div className="p-3 border-t border-border">
            <h3 className="font-medium text-sm uppercase tracking-wider text-muted-foreground mb-2">Tools</h3>
            <div className="space-y-1">
              <button onClick={addTextOverlay} className="w-full flex items-center gap-2 p-2 hover:bg-accent rounded-lg text-sm transition-colors"><Type className="w-4 h-4" /> Add Text Overlay</button>
              <button onClick={() => setShowMediaPicker(true)} className="w-full flex items-center gap-2 p-2 hover:bg-accent rounded-lg text-sm transition-colors"><Music className="w-4 h-4" /> Add Audio Track</button>
              <button className="w-full flex items-center gap-2 p-2 hover:bg-accent rounded-lg text-sm transition-colors"><Layers className="w-4 h-4" /> Add Transition</button>
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden">
            <div className="relative" style={{ width: aspectRatio.width / (aspectRatio.height / 400), height: 400, maxWidth: '100%', maxHeight: 'calc(100vh - 200px)' }}>
              <video ref={videoRef} className="w-full h-full object-contain" onTimeUpdate={() => { if (videoRef.current && isPlaying) { setPlayheadPosition(videoRef.current.currentTime); setCurrentTime(videoRef.current.currentTime) } }} onLoadedMetadata={() => { if (videoRef.current) setVideoDuration(videoRef.current.duration) }} onEnded={() => { setIsPlaying(false); setPlayheadPosition(0) }}>
                {selectedClip?.mediaId && <source src={`file://${mediaItems.find(m => m.id === selectedClip.mediaId)?.file_path}`} type={mediaItems.find(m => m.id === selectedClip.mediaId)?.mime_type} />}
              </video>
              {selectedClip?.type === 'text' && selectedClip.textContent && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ fontSize: `${selectedClip.textStyle?.fontSize || 48}px`, fontFamily: selectedClip.textStyle?.fontFamily, color: selectedClip.textStyle?.color, backgroundColor: selectedClip.textStyle?.backgroundColor, textAlign: selectedClip.textStyle?.alignment, top: `${selectedClip.textStyle?.position.y || 80}%`, left: `${selectedClip.textStyle?.position.x || 50}%`, transform: 'translate(-50%, -50%)', padding: '8px 16px', borderRadius: '4px' }}>
                  {selectedClip.textContent}
                </div>
              )}
              {!isPlaying && <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/50 transition-colors"><Play className="w-16 h-16 text-white" /></button>}
            </div>
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white text-sm px-4"><span>{formatTime(currentTime)}</span><span className="text-muted-foreground">{formatTime(videoDuration)}</span></div>
          </div>

          <div className="h-96 border-t border-border bg-card flex flex-col">
            <div className="flex items-center justify-between p-2 border-b border-border bg-background">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <button onClick={skipBackward} className="p-1.5 hover:bg-accent rounded" title="Skip Back 5s"><SkipBack className="w-4 h-4" /></button>
                  <button onClick={togglePlay} className="p-1.5 hover:bg-accent rounded" title={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}</button>
                  <button onClick={skipForward} className="p-1.5 hover:bg-accent rounded" title="Skip Forward 5s"><SkipForward className="w-4 h-4" /></button>
                </div>
                <div className="w-24 text-center text-sm font-mono text-muted-foreground">{formatTime(currentTime)} / {formatTime(videoDuration)}</div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={snapToGrid} onChange={e => setSnapToGrid(e.target.checked)} className="rounded" /> Snap</label>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">Zoom</span><input type="range" min="10" max="200" value={zoomLevel} onChange={e => setZoomLevel(Number(e.target.value))} className="w-32" /><span className="text-sm text-muted-foreground w-10">{zoomLevel}px/s</span></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">Tracks</span><select value={tracks} onChange={e => setTracks(Number(e.target.value))} className="px-2 py-1 text-sm border border-border rounded bg-background">{[1,2,3,4,5,6,7,8].map(t => <option key={t} value={t}>{t}</option>)}</select></div>
              </div>
            </div>

            <div className="flex-1 relative overflow-auto" ref={timelineRef} onClick={handleTimelineClick}>
              <div className="absolute left-0 top-0 bottom-0 w-px bg-primary pointer-events-none" style={{ left: `${(playheadPosition / Math.max(videoDuration, 1)) * 100}%` }} />
              <div className="h-8 border-b border-border bg-background flex items-end px-4" style={{ minWidth: `${videoDuration * zoomLevel}px` }}>
                {Array.from({ length: Math.ceil(videoDuration) + 1 }).map((_, i) => <div key={i} className="w-px h-4 bg-border" style={{ left: `${i * zoomLevel}px`, position: 'absolute' }} />)}
              </div>
              <div className="relative" style={{ minWidth: `${videoDuration * zoomLevel}px`, minHeight: `${tracks * 80}px` }}>
                {Array.from({ length: tracks }).map((_, trackIndex) => (
                  <div key={trackIndex} className="relative border-b border-border" style={{ height: '80px' }}>
                    <div className="absolute left-0 top-0 w-16 h-full flex items-center justify-center text-xs text-muted-foreground bg-background border-r border-border">V{trackIndex + 1}</div>
                    {clips.filter(c => c.track === trackIndex).map(clip => (
                      <div key={clip.id} className="absolute h-14 rounded cursor-pointer transition-all" style={{ left: `${clip.startTime * zoomLevel}px`, width: `${clip.duration * zoomLevel}px`, top: '33px', backgroundColor: clip.type === 'video' ? 'hsl(var(--primary))' : clip.type === 'image' ? 'hsl(var(--secondary))' : clip.type === 'text' ? 'hsl(var(--accent))' : 'hsl(var(--muted))', opacity: selectedClipId === clip.id ? 1 : 0.8, border: selectedClipId === clip.id ? '2px solid hsl(var(--primary))' : 'none', zIndex: selectedClipId === clip.id ? 10 : 1 }} onClick={e => { e.stopPropagation(); setSelectedClipId(clip.id); if (clip.type === 'text') setShowTextEditor(true) }} onDoubleClick={() => splitClip(clip.id, playheadPosition)} onMouseDown={e => { e.stopPropagation(); const startX = e.clientX; const startTime = clip.startTime; const moveHandler = (moveEvent: MouseEvent) => { const delta = (moveEvent.clientX - startX) / zoomLevel; const newTime = Math.max(0, startTime + delta); updateClip(clip.id, { startTime: newTime }) }; const upHandler = () => { document.removeEventListener('mousemove', moveHandler); document.removeEventListener('mouseup', upHandler) }; document.addEventListener('mousemove', moveHandler); document.addEventListener('mouseup', upHandler) }}>
                        <div className="flex items-center justify-between px-2 h-full text-white text-xs overflow-hidden"><span className="truncate">{clip.name}</span>{clip.type === 'video' && <span>{formatTime(clip.trimStart)} - {formatTime(clip.trimEnd)}</span>}</div>
                        <div className="absolute left-0 top-0 w-1 h-full bg-white/50 cursor-ew-resize hover:bg-white" /><div className="absolute right-0 top-0 w-1 h-full bg-white/50 cursor-ew-resize hover:bg-white" />
                      </div>
                    ))}
                  </div>
                ))}
                <div ref={playheadRef} className="absolute top-0 bottom-0 w-px bg-red-500 pointer-events-none" style={{ left: `${(playheadPosition / Math.max(videoDuration, 1)) * 100}%`, zIndex: 100 }}>
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 -mb-1 px-1 py-0.5 bg-red-500 text-white text-xs rounded whitespace-nowrap">{formatTime(playheadPosition)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="w-80 border-l border-border bg-card flex flex-col overflow-hidden">
          {selectedClip ? (
            <>
              <div className="p-3 border-b border-border flex items-center justify-between"><h3 className="font-medium">Clip Properties</h3><button onClick={() => setSelectedClipId(null)} className="p-1 hover:bg-accent rounded"><X className="w-4 h-4" /></button></div>
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                <div><label className="block text-sm font-medium mb-1">Name</label><input type="text" value={selectedClip.name} onChange={e => updateClip(selectedClip.id, { name: e.target.value })} className="w-full px-3 py-2 border border-border rounded bg-background" /></div>
                <div className="grid grid-cols-2 gap-2"><div><label className="block text-sm font-medium mb-1">Start Time</label><input type="number" step="0.1" value={selectedClip.startTime} onChange={e => updateClip(selectedClip.id, { startTime: Number(e.target.value) })} className="w-full px-3 py-2 border border-border rounded bg-background" /></div><div><label className="block text-sm font-medium mb-1">Duration</label><input type="number" step="0.1" value={selectedClip.duration} onChange={e => updateClip(selectedClip.id, { duration: Number(e.target.value) })} className="w-full px-3 py-2 border border-border rounded bg-background" /></div></div>
                {selectedClip.type === 'video' && <div className="border-t border-border pt-4"><h4 className="font-medium mb-2">Trim</h4><div className="space-y-2"><div><label className="block text-sm font-medium mb-1">Trim Start: {formatTime(selectedClip.trimStart)}</label><input type="range" min={0} max={selectedClip.duration} step="0.1" value={selectedClip.trimStart} onChange={e => updateClip(selectedClip.id, { trimStart: Number(e.target.value) })} className="w-full" /></div><div><label className="block text-sm font-medium mb-1">Trim End: {formatTime(selectedClip.trimEnd)}</label><input type="range" min={0} max={selectedClip.duration} step="0.1" value={selectedClip.trimEnd} onChange={e => updateClip(selectedClip.id, { trimEnd: Number(e.target.value) })} className="w-full" /></div></div></div>}
                {selectedClip.type === 'text' && selectedClip.textStyle && <div className="border-t border-border pt-4"><h4 className="font-medium mb-2">Text Style</h4><div className="space-y-2"><div><label className="block text-sm font-medium mb-1">Content</label><textarea value={selectedClip.textContent || ''} onChange={e => updateClip(selectedClip.id, { textContent: e.target.value })} className="w-full px-3 py-2 border border-border rounded bg-background" rows={3} /></div><div><label className="block text-sm font-medium mb-1">Font Size: {selectedClip.textStyle.fontSize}px</label><input type="range" min={12} max={120} value={selectedClip.textStyle.fontSize} onChange={e => updateClip(selectedClip.id, { textStyle: { ...selectedClip.textStyle!, fontSize: Number(e.target.value) } })} className="w-full" /></div><div><label className="block text-sm font-medium mb-1">Color</label><input type="color" value={selectedClip.textStyle.color} onChange={e => updateClip(selectedClip.id, { textStyle: { ...selectedClip.textStyle!, color: e.target.value } })} className="w-full h-8 border border-border rounded bg-background" /></div><div><label className="block text-sm font-medium mb-1">Background</label><input type="color" value={selectedClip.textStyle.backgroundColor} onChange={e => updateClip(selectedClip.id, { textStyle: { ...selectedClip.textStyle!, backgroundColor: e.target.value } })} className="w-full h-8 border border-border rounded bg-background" /></div><div className="grid grid-cols-2 gap-2"><div><label className="block text-sm font-medium mb-1">X Position: {selectedClip.textStyle.position.x}%</label><input type="range" min={0} max={100} value={selectedClip.textStyle.position.x} onChange={e => updateClip(selectedClip.id, { textStyle: { ...selectedClip.textStyle!, position: { ...selectedClip.textStyle!.position, x: Number(e.target.value) } } })} className="w-full" /></div><div><label className="block text-sm font-medium mb-1">Y Position: {selectedClip.textStyle.position.y}%</label><input type="range" min={0} max={100} value={selectedClip.textStyle.position.y} onChange={e => updateClip(selectedClip.id, { textStyle: { ...selectedClip.textStyle!, position: { ...selectedClip.textStyle!.position, y: Number(e.target.value) } } })} className="w-full" /></div></div></div></div>}
                <div className="flex gap-2 pt-4 border-t border-border"><button onClick={() => duplicateClip(selectedClip.id)} className="flex-1 px-3 py-2 border border-border rounded bg-background hover:bg-accent text-sm">Duplicate</button><button onClick={() => removeClip(selectedClip.id)} className="flex-1 px-3 py-2 border border-border rounded bg-background hover:bg-red-500/10 text-red-500 text-sm"><Trash2 className="w-4 h-4 mr-1 inline" /> Delete</button></div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground"><p className="text-center px-4">Select a clip to edit its properties</p></div>
          )}
        </div>
      </div>

      {showExportModal && <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"><div className="bg-card rounded-xl p-6 w-full max-w-md"><h2 className="text-xl font-semibold mb-4">Export Video</h2><div className="space-y-4"><div><label className="block text-sm font-medium mb-1">Quality</label><select className="w-full px-3 py-2 border border-border rounded bg-background"><option value="high">High (1080p/4K)</option><option value="medium">Medium (720p)</option><option value="low">Low (480p)</option></select></div><div><label className="block text-sm font-medium mb-1">Format</label><select className="w-full px-3 py-2 border border-border rounded bg-background"><option value="mp4">MP4 (H.264)</option><option value="webm">WebM (VP9)</option><option value="mov">MOV (ProRes)</option></select></div><div className="flex gap-2 justify-end"><button onClick={() => setShowExportModal(false)} className="px-4 py-2 border border-border rounded bg-background hover:bg-accent">Cancel</button><button onClick={() => handleExport('', 'high')} className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90">Export</button></div></div></div></div>}

      {showProjectSettings && <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"><div className="bg-card rounded-xl p-6 w-full max-w-md"><h2 className="text-xl font-semibold mb-4">Project Settings</h2><div className="space-y-4"><div><label className="block text-sm font-medium mb-1">Project Name</label><input type="text" value={project?.name || ''} onChange={e => setProject(p => p ? { ...p, name: e.target.value } : null)} className="w-full px-3 py-2 border border-border rounded bg-background" /></div><div><label className="block text-sm font-medium mb-1">Aspect Ratio</label><select value={project?.aspect_ratio} onChange={e => setProject(p => p ? { ...p, aspect_ratio: e.target.value as AspectRatio } : null)} className="w-full px-3 py-2 border border-border rounded bg-background">{ASPECT_RATIOS.map(ar => <option key={ar.value} value={ar.value}>{ar.label}</option>)}</select></div><div className="flex gap-2 justify-end"><button onClick={() => setShowProjectSettings(false)} className="px-4 py-2 border border-border rounded bg-background hover:bg-accent">Close</button></div></div></div></div>}

      {showTextEditor && selectedClip?.type === 'text' && <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"><div className="bg-card rounded-xl p-6 w-full max-w-lg"><h2 className="text-xl font-semibold mb-4">Edit Text</h2><div className="space-y-4"><textarea value={selectedClip.textContent || ''} onChange={e => updateClip(selectedClip.id, { textContent: e.target.value })} className="w-full px-3 py-2 border border-border rounded bg-background" rows={4} placeholder="Enter your text..." /><div className="flex gap-2 justify-end"><button onClick={() => setShowTextEditor(false)} className="px-4 py-2 border border-border rounded bg-background hover:bg-accent">Done</button></div></div></div></div>}
    </div>
  )
}
