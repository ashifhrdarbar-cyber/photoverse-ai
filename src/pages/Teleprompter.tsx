import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUIStore } from '@/stores/useUIStore'
import { Play, Pause, CircleStop, RotateCcw, Minus, Plus, Save, Loader2, X, ChevronLeft, Mic, MicOff, Settings, Download } from 'lucide-react'

interface Script {
  id: string
  title: string
  content: string
  createdAt: Date
  updatedAt: Date
}

export function Teleprompter() {
  const navigate = useNavigate()
  const { theme } = useUIStore()

  const [scripts, setScripts] = useState<Script[]>([])
  const [currentScript, setCurrentScript] = useState<Script | null>(null)
  const [content, setContent] = useState('')
  const [fontSize, setFontSize] = useState(48)
  const [scrollSpeed, setScrollSpeed] = useState(50)
  const [isScrolling, setIsScrolling] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isMirrored, setIsMirrored] = useState(false)
  const [showScriptManager, setShowScriptManager] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [newScriptTitle, setNewScriptTitle] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [scrollPosition, setScrollPosition] = useState(0)

  const teleprompterRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const animationFrameRef = useRef<number>()
  const recordingIntervalRef = useRef<number>()
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])

  // Load scripts from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('teleprompter_scripts')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setScripts(parsed.map((s: any) => ({
          ...s,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
        })))
      } catch (e) {
        console.error('Failed to load scripts:', e)
      }
    }
  }, [])

  // Save scripts to localStorage
  useEffect(() => {
    localStorage.setItem('teleprompter_scripts', JSON.stringify(scripts))
  }, [scripts])

  // Auto-save current script
  useEffect(() => {
    if (!currentScript) return
    const timeout = setTimeout(() => {
      setScripts(prev => prev.map(s => s.id === currentScript.id
        ? { ...s, content, updatedAt: new Date() }
        : s
      ))
    }, 1000)
    return () => clearTimeout(timeout)
  }, [content, currentScript])

  const handleScroll = useCallback(() => {
    if (!isScrolling || !contentRef.current) return

    const container = teleprompterRef.current
    const contentEl = contentRef.current
    if (!container || !contentEl) return

    const scrollAmount = scrollSpeed / 10
    const newPosition = scrollPosition + scrollAmount

    if (newPosition >= contentEl.scrollHeight - container.clientHeight) {
      setIsScrolling(false)
      return
    }

    setScrollPosition(newPosition)
    container.scrollTop = newPosition
    animationFrameRef.current = requestAnimationFrame(handleScroll)
  }, [isScrolling, scrollSpeed, scrollPosition])

  useEffect(() => {
    if (isScrolling) {
      animationFrameRef.current = requestAnimationFrame(handleScroll)
    } else {
      if (animationFrameRef.current !== undefined) cancelAnimationFrame(animationFrameRef.current)
    }
    return () => {
      if (animationFrameRef.current !== undefined) cancelAnimationFrame(animationFrameRef.current)
    }
  }, [isScrolling, handleScroll])

  const toggleScroll = () => {
    setIsScrolling(prev => !prev)
    if (!isScrolling) setScrollPosition(0)
  }

  const resetScroll = () => {
    setIsScrolling(false)
    setScrollPosition(0)
    if (teleprompterRef.current) teleprompterRef.current.scrollTop = 0
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case ' ':
        e.preventDefault()
        toggleScroll()
        break
      case 'ArrowUp':
        e.preventDefault()
        setScrollSpeed(prev => Math.min(200, prev + 10))
        break
      case 'ArrowDown':
        e.preventDefault()
        setScrollSpeed(prev => Math.max(10, prev - 10))
        break
      case 'ArrowLeft':
        e.preventDefault()
        setFontSize(prev => Math.max(12, prev - 2))
        break
      case 'ArrowRight':
        e.preventDefault()
        setFontSize(prev => Math.min(120, prev + 2))
        break
      case 'Home':
        e.preventDefault()
        resetScroll()
        break
      case 'End':
        e.preventDefault()
        if (teleprompterRef.current && contentRef.current) {
          teleprompterRef.current.scrollTop = contentRef.current.scrollHeight
        }
        break
    }
  }

  const createNewScript = () => {
    if (!newScriptTitle.trim()) return
    const newScript: Script = {
      id: crypto.randomUUID(),
      title: newScriptTitle,
      content: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    setScripts(prev => [...prev, newScript])
    setCurrentScript(newScript)
    setContent('')
    setNewScriptTitle('')
    setShowScriptManager(false)
  }

  const loadScript = (script: Script) => {
    setCurrentScript(script)
    setContent(script.content)
    setShowScriptManager(false)
    resetScroll()
  }

  const deleteScript = (id: string) => {
    setScripts(prev => prev.filter(s => s.id !== id))
    if (currentScript?.id === id) {
      setCurrentScript(null)
      setContent('')
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      const videoElement = document.createElement('video')
      videoElement.srcObject = stream
      videoElement.muted = true
      videoElement.playsInline = true
      await videoElement.play()

      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' })
      recordedChunksRef.current = []

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data)
      }

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `teleprompter-${Date.now()}.webm`
        a.click()
        URL.revokeObjectURL(url)
        stream.getTracks().forEach(t => t.stop())
      }

      mediaRecorderRef.current.start(100)
      setIsRecording(true)
      setRecordingTime(0)
      recordingIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1)
      }, 1000)
    } catch (err) {
      console.error('Recording failed:', err)
      alert('Failed to start recording. Please check camera/microphone permissions.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current)
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const exportScript = () => {
    if (!currentScript) return
    const blob = new Blob([currentScript.content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${currentScript.title}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="h-full flex flex-col bg-background" onKeyDown={handleKeyDown}>
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-accent rounded-lg transition-colors" title="Back"><ChevronLeft className="w-5 h-5" /></button>
          <h1 className="text-xl font-semibold">Teleprompter</h1>
          {currentScript && (
            <span className="px-3 py-1 bg-primary/10 text-primary text-sm rounded-full">
              {currentScript.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setShowScriptManager(true)} className="p-2 hover:bg-accent rounded-lg transition-colors" title="Script Manager"><Settings className="w-5 h-5" /></button>
          {currentScript && (
            <button onClick={exportScript} className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-accent transition-colors" title="Export Script"><Download className="w-4 h-4 mr-1" /> Export</button>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Controls */}
        <div className="w-80 border-r border-border bg-card flex flex-col overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="font-medium text-sm uppercase tracking-wider text-muted-foreground mb-3">Controls</h3>

            <div className="space-y-4">
              {/* Font Size */}
              <div>
                <label className="flex items-center justify-between text-sm mb-1">
                  <span>Font Size</span>
                  <span className="text-muted-foreground">{fontSize}px</span>
                </label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setFontSize(prev => Math.max(12, prev - 2))} className="p-2 border border-border rounded bg-background hover:bg-accent"><Minus className="w-4 h-4" /></button>
                  <input type="range" min="12" max="120" value={fontSize} onChange={e => setFontSize(Number(e.target.value))} className="flex-1" />
                  <button onClick={() => setFontSize(prev => Math.min(120, prev + 2))} className="p-2 border border-border rounded bg-background hover:bg-accent"><Plus className="w-4 h-4" /></button>
                </div>
              </div>

              {/* Scroll Speed */}
              <div>
                <label className="flex items-center justify-between text-sm mb-1">
                  <span>Scroll Speed</span>
                  <span className="text-muted-foreground">{scrollSpeed}</span>
                </label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setScrollSpeed(prev => Math.max(10, prev - 10))} className="p-2 border border-border rounded bg-background hover:bg-accent"><Minus className="w-4 h-4" /></button>
                  <input type="range" min="10" max="200" value={scrollSpeed} onChange={e => setScrollSpeed(Number(e.target.value))} className="flex-1" />
                  <button onClick={() => setScrollSpeed(prev => Math.min(200, prev + 10))} className="p-2 border border-border rounded bg-background hover:bg-accent"><Plus className="w-4 h-4" /></button>
                </div>
              </div>

              {/* Mirror Toggle */}
              <label className="flex items-center justify-between">
                <span className="text-sm">Mirror Text</span>
                <button onClick={() => setIsMirrored(prev => !prev)} className={`relative w-12 h-6 rounded-full transition-colors ${isMirrored ? 'bg-primary' : 'bg-border'}`}>
                  <span className={`absolute top-0.5 bottom-0.5 w-5 rounded-full bg-white transition-transform ${isMirrored ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </label>

              {/* Scroll Controls */}
              <div className="border-t border-border pt-4 space-y-2">
                <button
                  onClick={toggleScroll}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-colors
                    {isScrolling ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-green-500 text-white hover:bg-green-600'}"
                >
                  {isScrolling ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  {isScrolling ? 'Pause (Space)' : 'Start Scrolling (Space)'}
                </button>
                <button onClick={resetScroll} className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-border rounded-lg hover:bg-accent transition-colors">
                  <RotateCcw className="w-4 h-4" /> Reset Position (Home)
                </button>
              </div>

              {/* Recording Controls */}
              <div className="border-t border-border pt-4 space-y-2">
                <h4 className="font-medium text-sm">Recording</h4>
                <button
                  onClick={isRecording ? stopRecording : startRecording}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-colors ${isRecording ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-blue-500 text-white hover:bg-blue-600'}`}
                >
                  {isRecording ? <CircleStop className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  {isRecording ? `Stop Recording (${formatTime(recordingTime)})` : 'Start Recording'}
                </button>
                {isRecording && <div className="text-center text-sm text-red-500 font-mono">REC {formatTime(recordingTime)}</div>}
              </div>

              {/* Keyboard Shortcuts */}
              <div className="border-t border-border pt-4">
                <h4 className="font-medium text-sm mb-2">Shortcuts</h4>
                <div className="space-y-1 text-xs text-muted-foreground font-mono">
                  <div className="flex justify-between"><span>Space</span><span>Play/Pause</span></div>
                  <div className="flex justify-between"><span>↑/↓</span><span>Speed Up/Down</span></div>
                  <div className="flex justify-between"><span>←/→</span><span>Font Size -/+</span></div>
                  <div className="flex justify-between"><span>Home</span><span>Reset Position</span></div>
                  <div className="flex justify-between"><span>End</span><span>Jump to End</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Center - Teleprompter Display */}
        <div className="flex-1 flex flex-col relative overflow-hidden">
          <div className="flex-1 relative overflow-hidden bg-black" style={{ transform: isMirrored ? 'scaleX(-1)' : 'none' }}>
            <div
              ref={teleprompterRef}
              className="h-full w-full overflow-y-auto p-8 md:p-16"
              style={{ scrollBehavior: 'auto' }}
            >
              <div
                ref={contentRef}
                className="max-w-3xl mx-auto text-center leading-relaxed"
                style={{ fontSize: `${fontSize}px`, lineHeight: 1.6 }}
              >
                <textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Enter your script here... Press Space to start scrolling"
                  className="w-full min-h-[500px] bg-transparent border-none outline-none text-white resize-none text-center"
                  style={{ fontSize: `${fontSize}px`, lineHeight: 1.6, fontFamily: 'inherit' }}
                  spellCheck={false}
                />
                {(!content || content.trim() === '') && (
                  <div className="text-muted-foreground text-center py-20">
                    <p className="text-xl mb-4">Welcome to Teleprompter</p>
                    <p className="mb-2">Enter your script above or create a new script</p>
                    <p className="text-sm">Press <kbd className="px-2 py-0.5 bg-white/10 rounded">Space</kbd> to start/stop scrolling</p>
                  </div>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="absolute bottom-4 left-8 right-8 h-1 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-100"
                style={{ width: contentRef.current ? `${(scrollPosition / (contentRef.current.scrollHeight - (teleprompterRef.current?.clientHeight || 1))) * 100}%` : '0%' }}
              />
            </div>
          </div>
        </div>

        {/* Right Panel - Script Manager */}
        <div className="w-80 border-l border-border bg-card flex flex-col overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-medium text-sm uppercase tracking-wider text-muted-foreground">Scripts</h3>
            <button onClick={() => setShowScriptManager(true)} className="p-1 hover:bg-accent rounded"><Plus className="w-4 h-4" /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {scripts.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <p>No scripts yet</p>
                <button onClick={() => setShowScriptManager(true)} className="mt-2 text-primary hover:underline">Create your first script</button>
              </div>
            ) : (
              <div className="space-y-2">
                {scripts.map(script => (
                  <div
                    key={script.id}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${currentScript?.id === script.id ? 'bg-primary/10 border border-primary' : 'hover:bg-accent'}`}
                    onClick={() => loadScript(script)}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium truncate">{script.title}</h4>
                      <button
                        onClick={e => { e.stopPropagation(); deleteScript(script.id) }}
                        className="p-1 hover:bg-red-500/10 text-red-500 rounded"
                        title="Delete"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-1">{script.content.slice(0, 100)}...</p>
                    <p className="text-xs text-muted-foreground mt-1">Updated: {script.updatedAt.toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Script Manager Modal */}
      {showScriptManager && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-semibold mb-4">{currentScript ? 'Edit Script' : 'New Script'}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Title</label>
                <input
                  type="text"
                  value={newScriptTitle || (currentScript?.title || '')}
                  onChange={e => setNewScriptTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded bg-background"
                  placeholder="Script title"
                  autoFocus
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => { setShowScriptManager(false); setNewScriptTitle('') }} className="px-4 py-2 border border-border rounded bg-background hover:bg-accent">Cancel</button>
                <button onClick={currentScript ? () => { /* update logic */ } : createNewScript} className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90">
                  {currentScript ? 'Save Changes' : 'Create Script'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
