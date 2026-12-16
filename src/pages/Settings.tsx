import { useState, useEffect } from 'react'
import { useUIStore } from '@/stores/useUIStore'
import { invoke } from '@/lib/tauri'
import { AppSettings, Drive, ScanPath } from '@/lib/tauri'
import { Save, HardDrive, Database, Cpu, Eye, FolderPlus, Trash2, RefreshCw, Download, Upload, Shield, Bell, Palette, Zap, Loader2, ChevronRight, Check, X, Plus, Minus, Settings as SettingsIcon } from 'lucide-react'

interface LibraryStats {
  total_media: number
  total_images: number
  total_videos: number
  total_size: number
  total_people: number
  total_albums: number
  total_categories: number
  total_duplicates: number
  offline_media: number
  favorite_count: number
  hidden_count: number
}

export function Settings() {
  const { theme, setTheme } = useUIStore()

  const [activeTab, setActiveTab] = useState<'general' | 'storage' | 'ai' | 'face' | 'backup' | 'advanced'>('general')
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [drives, setDrives] = useState<Drive[]>([])
  const [scanPaths, setScanPaths] = useState<ScanPath[]>([])
  const [stats, setStats] = useState<LibraryStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isScanning, setIsScanning] = useState(false)
  const [scanProgress, setScanProgress] = useState<{ current: number; total: number; file: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [newScanPath, setNewScanPath] = useState('')
  const [newScanDriveId, setNewScanDriveId] = useState('')
  const [isRecursive, setIsRecursive] = useState(true)

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setIsLoading(true)
        const [appSettings, drivesData, statsData] = await Promise.all([
          invoke<AppSettings[]>('get_settings'),
          invoke<Drive[]>('get_drives'),
          invoke<LibraryStats>('get_library_stats'),
        ])

        const settingsMap: Record<string, string> = {}
        appSettings.forEach(s => { settingsMap[s.key] = s.value })
        setSettings(settingsMap)
        setDrives(drivesData)
        setStats(statsData)

        if (drivesData.length > 0) {
          const paths = await invoke<ScanPath[]>('get_scan_paths', { drive_id: drivesData[0].id })
          setScanPaths(paths)
        }
      } catch (err) {
        console.error('Failed to load settings:', err)
        setError('Failed to load settings')
      } finally {
        setIsLoading(false)
      }
    }
    loadSettings()
  }, [])

  useEffect(() => {
    if (newScanDriveId) {
      invoke<ScanPath[]>('get_scan_paths', { drive_id: newScanDriveId })
        .then(setScanPaths)
        .catch(console.error)
    }
  }, [newScanDriveId])

  const updateSetting = async (key: string, value: string) => {
    try {
      await invoke('update_settings', { settings: [[key, value]] })
      setSettings(prev => ({ ...prev, [key]: value }))
      setSuccess('Setting saved')
      setTimeout(() => setSuccess(null), 2000)
    } catch (err) {
      console.error('Failed to save setting:', err)
      setError('Failed to save setting')
      setTimeout(() => setError(null), 3000)
    }
  }

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme)
    updateSetting('theme', newTheme)
  }

  const startScan = async () => {
    if (!newScanDriveId) {
      setError('Please select a drive')
      return
    }
    try {
      setIsScanning(true)
      setScanProgress({ current: 0, total: 0, file: 'Starting...' })
      await invoke('start_scan', { drive_id: newScanDriveId, path_id: undefined })
      setSuccess('Scan started')
      const interval = setInterval(async () => {
        try {
          const status = await invoke<{ files_processed: number; files_total: number; current_file?: string; status: string }>('get_scan_status')
          setScanProgress({ current: status.files_processed, total: status.files_total, file: status.current_file || '' })
          if (status.status !== 'scanning') {
            clearInterval(interval)
            setIsScanning(false)
            setScanProgress(null)
            setSuccess('Scan completed')
          }
        } catch {
          clearInterval(interval)
          setIsScanning(false)
        }
      }, 1000)
    } catch (err) {
      console.error('Scan failed:', err)
      setError('Failed to start scan')
      setIsScanning(false)
    }
  }

  const addScanPath = async () => {
    if (!newScanPath.trim() || !newScanDriveId) return
    try {
      await invoke('add_scan_path', {
        drive_id: newScanDriveId,
        path: newScanPath,
        is_recursive: isRecursive,
      })
      const paths = await invoke<ScanPath[]>('get_scan_paths', { drive_id: newScanDriveId })
      setScanPaths(paths)
      setNewScanPath('')
      setSuccess('Scan path added')
    } catch (err) {
      console.error('Failed to add scan path:', err)
      setError('Failed to add scan path')
    }
  }

  const removeScanPath = async (pathId: string) => {
    try {
      await invoke('remove_scan_path', { path_id: pathId })
      const paths = await invoke<ScanPath[]>('get_scan_paths', { drive_id: newScanDriveId })
      setScanPaths(paths)
      setSuccess('Scan path removed')
    } catch (err) {
      console.error('Failed to remove scan path:', err)
      setError('Failed to remove scan path')
    }
  }

  const exportCatalog = async () => {
    try {
      const path = await invoke<string>('export_catalog', { path: '' })
      setSuccess(`Catalog exported to ${path}`)
    } catch (err) {
      console.error('Export failed:', err)
      setError('Failed to export catalog')
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDriveType = (type: string) => {
    const icons: Record<string, string> = {
      internal: '💾',
      external: '🔌',
      network: '🌐',
      removable: '💿',
      unknown: '❓',
    }
    return `${icons[type] || '❓'} ${type.charAt(0).toUpperCase() + type.slice(1)}`
  }

  const tabs = [
    { id: 'general', label: 'General', icon: SettingsIcon },
    { id: 'storage', label: 'Storage', icon: HardDrive },
    { id: 'ai', label: 'AI & ML', icon: Cpu },
    { id: 'face', label: 'Face Recognition', icon: Eye },
    { id: 'backup', label: 'Backup & Sync', icon: Database },
    { id: 'advanced', label: 'Advanced', icon: Shield },
  ]

  if (isLoading) {
    return <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
  }

  return (
    <div className="h-full flex flex-col bg-background">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold">Settings</h1>
        </div>
        <div className="flex items-center gap-2">
          {success && <div className="px-3 py-1 bg-green-500/10 text-green-500 text-sm rounded-lg">{success}</div>}
          {error && <div className="px-3 py-1 bg-red-500/10 text-red-500 text-sm rounded-lg">{error}</div>}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-64 border-r border-border bg-card flex flex-col">
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <tab.icon className="w-5 h-5" />
                {tab.label}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-border text-xs text-muted-foreground">
            PhotoVerse AI v0.1.0
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {activeTab === 'general' && (
            <div className="max-w-3xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4">Appearance</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Theme</label>
                    <div className="grid grid-cols-3 gap-3">
                      {(['light', 'dark', 'system'] as const).map(t => (
                        <button
                          key={t}
                          onClick={() => handleThemeChange(t)}
                          className={`p-4 rounded-lg border-2 transition-all ${
                            theme === t
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <div className="capitalize font-medium">{t}</div>
                          <div className="text-sm text-muted-foreground mt-1">
                            {t === 'light' && 'Always light mode'}
                            {t === 'dark' && 'Always dark mode'}
                            {t === 'system' && 'Follow system preference'}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Thumbnail Size</label>
                    <select
                      value={settings.thumbnail_size || 'medium'}
                      onChange={e => updateSetting('thumbnail_size', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="small">Small (128px)</option>
                      <option value="medium">Medium (256px)</option>
                      <option value="large">Large (512px)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Grid Density</label>
                    <select
                      value={settings.grid_density || 'comfortable'}
                      onChange={e => updateSetting('grid_density', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="compact">Compact</option>
                      <option value="comfortable">Comfortable</option>
                      <option value="spacious">Spacious</option>
                    </select>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Behavior</h2>
                <div className="space-y-3">
                  {[
                    { key: 'auto_scan_new_drives', label: 'Automatically scan new drives when connected' },
                    { key: 'show_hidden_files', label: 'Show hidden files in library' },
                    { key: 'confirm_delete', label: 'Confirm before deleting media' },
                    { key: 'auto_generate_thumbnails', label: 'Auto-generate thumbnails on import' },
                    { key: 'enable_slideshow', label: 'Enable slideshow mode' },
                  ].map(item => (
                    <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings[item.key] === 'true'}
                        onChange={e => updateSetting(item.key, e.target.checked.toString())}
                        className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                      />
                      <span className="text-sm">{item.label}</span>
                    </label>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Performance</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Max Concurrent Scans</label>
                    <select
                      value={settings.max_concurrent_scans || '2'}
                      onChange={e => updateSetting('max_concurrent_scans', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="4">4</option>
                      <option value="8">8</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">CPU Usage Limit</label>
                    <select
                      value={settings.cpu_limit || '75'}
                      onChange={e => updateSetting('cpu_limit', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="25">25%</option>
                      <option value="50">50%</option>
                      <option value="75">75%</option>
                      <option value="100">100%</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Thumbnail Cache Location</label>
                    <input
                      type="text"
                      value={settings.thumbnail_cache_path || ''}
                      onChange={e => updateSetting('thumbnail_cache_path', e.target.value)}
                      className="w-full max-w-md px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                      placeholder="Default: AppData/PhotoVerse AI/thumbnails"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="max-w-4xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4">Connected Drives</h2>
                {drives.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <HardDrive className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No drives found. Connect a drive and click refresh.</p>
                    <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 border border-border rounded hover:bg-accent">Refresh Drives</button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {drives.map(drive => (
                      <div key={drive.id} className="p-4 border border-border rounded-lg bg-background">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-lg">{formatDriveType(drive.drive_type)}</span>
                              <h3 className="font-medium truncate">{drive.name || drive.volume_label || 'Unnamed Drive'}</h3>
                              <span className={`px-2 py-0.5 text-xs rounded-full ${
                                drive.is_indexed ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'
                              }`}>
                                {drive.is_indexed ? 'Indexed' : 'Not Indexed'}
                              </span>
                              <span className={`px-2 py-0.5 text-xs rounded-full ${
                                drive.last_seen > new Date(Date.now() - 3600000) ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'
                              }`}>
                                {drive.last_seen > new Date(Date.now() - 3600000) ? 'Online' : 'Offline'}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-muted-foreground">
                              <div><span className="font-medium">Mount:</span> {drive.mount_point}</div>
                              <div><span className="font-medium">Total:</span> {formatBytes(drive.total_space)}</div>
                              <div><span className="font-medium">Free:</span> {formatBytes(drive.free_space)}</div>
                              <div><span className="font-medium">Media:</span> {drive.media_count} photos, {drive.video_count} videos</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {drive.is_indexed && (
                              <button
                                onClick={() => { setNewScanDriveId(drive.id); startScan() }}
                                disabled={isScanning}
                                className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm hover:bg-primary/90 disabled:opacity-50"
                              >
                                {isScanning && newScanDriveId === drive.id ? 'Scanning...' : 'Scan'}
                              </button>
                            )}
                            {!drive.is_indexed && (
                              <button
                                onClick={() => { setNewScanDriveId(drive.id); setActiveTab('storage') }}
                                className="px-3 py-1.5 border border-border rounded text-sm hover:bg-accent"
                              >
                                Setup Indexing
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center justify-between">
                  Scan Paths
                  <button onClick={() => setNewScanPath('')} className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm hover:bg-primary/90">Add Path</button>
                </h2>

                {drives.length > 0 && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Select Drive</label>
                    <select
                      value={newScanDriveId}
                      onChange={e => setNewScanDriveId(e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="">Select a drive...</option>
                      {drives.map(d => <option key={d.id} value={d.id}>{d.name || d.mount_point}</option>)}
                    </select>
                  </div>
                )}

                {newScanDriveId && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newScanPath}
                        onChange={e => setNewScanPath(e.target.value)}
                        placeholder="Enter folder path (e.g., D:\Photos\2024)"
                        className="flex-1 px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                      />
                      <label className="flex items-center gap-2 px-3">
                        <input
                          type="checkbox"
                          checked={isRecursive}
                          onChange={e => setIsRecursive(e.target.checked)}
                          className="w-4 h-4 rounded border-border text-primary"
                        />
                        Recursive
                      </label>
                      <button onClick={addScanPath} className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90">Add</button>
                    </div>

                    {scanPaths.length > 0 && (
                      <div className="space-y-2">
                        {scanPaths.map(path => (
                          <div key={path.id} className="flex items-center justify-between p-3 border border-border rounded bg-background">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className="text-lg">{path.is_recursive ? '📁' : '📄'}</span>
                              <div className="min-w-0">
                                <p className="font-mono text-sm truncate">{path.path}</p>
                                <p className="text-xs text-muted-foreground">
                                  {path.file_count} files • Last scanned: {path.last_scanned ? new Date(path.last_scanned).toLocaleString() : 'Never'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 text-xs rounded-full ${
                                path.is_excluded ? 'bg-red-500/10 text-red-500' : 'bg-green-500/10 text-green-500'
                              }`}>
                                {path.is_excluded ? 'Excluded' : 'Included'}
                              </span>
                              <button onClick={() => removeScanPath(path.id)} className="p-2 hover:bg-red-500/10 text-red-500 rounded" title="Remove"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
          {activeTab === 'ai' && (
            <div className="max-w-3xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Cpu className="w-5 h-5" /> AI Processing</h2>
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg bg-background">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-medium">Local AI Inference</h3>
                        <p className="text-sm text-muted-foreground">Run all AI models locally on your device (recommended for privacy)</p>
                      </div>
                      <button className="px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm" disabled>Enabled</button>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div><span className="font-medium">Face Detection:</span> ONNX Runtime (RetinaFace)</div>
                      <div><span className="font-medium">Face Embedding:</span> ONNX Runtime (ArcFace)</div>
                      <div><span className="font-medium">Image Categorization:</span> ONNX Runtime (MobileNet)</div>
                      <div><span className="font-medium">Device:</span> {settings.ai_device || 'CPU'}</div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Inference Device</label>
                    <select
                      value={settings.ai_device || 'cpu'}
                      onChange={e => updateSetting('ai_device', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                    >
                      <option value="cpu">CPU</option>
                      <option value="cuda">CUDA (NVIDIA GPU)</option>
                      <option value="directml">DirectML (Windows GPU)</option>
                      <option value="coreml">CoreML (Apple Silicon)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Models Directory</label>
                    <input
                      type="text"
                      value={settings.models_path || ''}
                      onChange={e => updateSetting('models_path', e.target.value)}
                      className="w-full max-w-md px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                      placeholder="Default: AppData/PhotoVerse AI/models"
                    />
                    <p className="text-sm text-muted-foreground mt-1">Place .onnx model files here: face_detector.onnx, face_embedder.onnx, categorizer.onnx</p>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">AI Features</h2>
                <div className="space-y-3">
                  {[
                    { key: 'enable_face_detection', label: 'Enable face detection and recognition' },
                    { key: 'enable_auto_categorize', label: 'Auto-categorize images (places, subjects, events)' },
                    { key: 'enable_duplicate_detection', label: 'Enable duplicate detection' },
                    { key: 'enable_scene_analysis', label: 'Enable scene analysis for smart albums' },
                  ].map(item => (
                    <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings[item.key] !== 'false'}
                        onChange={e => updateSetting(item.key, e.target.checked.toString())}
                        className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                      />
                      <span className="text-sm">{item.label}</span>
                    </label>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Confidence Thresholds</h2>
                <div className="space-y-4">
                  {[
                    { key: 'face_detection_threshold', label: 'Face Detection Confidence', min: 0.1, max: 1, step: 0.05, default: '0.5' },
                    { key: 'face_recognition_threshold', label: 'Face Recognition Similarity', min: 0.5, max: 1, step: 0.01, default: '0.6' },
                    { key: 'categorization_threshold', label: 'Categorization Confidence', min: 0.1, max: 1, step: 0.05, default: '0.3' },
                    { key: 'duplicate_threshold', label: 'Duplicate Detection Threshold', min: 0.5, max: 1, step: 0.01, default: '0.95' },
                  ].map(item => (
                    <div key={item.key}>
                      <label className="flex items-center justify-between text-sm mb-1">
                        <span>{item.label}</span>
                        <span className="text-muted-foreground">{settings[item.key] || item.default}</span>
                      </label>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={parseFloat(settings[item.key] || item.default)}
                        onChange={e => updateSetting(item.key, e.target.value)}
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'face' && (
            <div className="max-w-3xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Eye className="w-5 h-5" /> Face Recognition Settings</h2>
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg bg-background">
                    <h3 className="font-medium mb-2">Privacy Notice</h3>
                    <p className="text-sm text-muted-foreground">
                      All face recognition processing happens locally on your device. Face embeddings are stored in your local database
                      and are never sent to external servers. You have full control over your data.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {[
                      { key: 'face_recognition_enabled', label: 'Enable face recognition', default: true },
                      { key: 'face_auto_group', label: 'Automatically group similar faces', default: true },
                      { key: 'face_suggest_names', label: 'Suggest names for unnamed faces', default: true },
                      { key: 'face_show_in_search', label: 'Include faces in search results', default: true },
                    ].map(item => (
                      <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings[item.key] !== 'false'}
                          onChange={e => updateSetting(item.key, e.target.checked.toString())}
                          className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                        />
                        <span className="text-sm">{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Face Data Management</h2>
                <div className="space-y-3">
                  <button className="w-full px-4 py-3 border border-border rounded-lg bg-background hover:bg-accent text-left flex items-center gap-3">
                    <Zap className="w-5 h-5 text-primary" />
                    <div>
                      <p className="font-medium">Re-process All Faces</p>
                      <p className="text-sm text-muted-foreground">Re-run face detection on all images with updated models</p>
                    </div>
                  </button>
                  <button className="w-full px-4 py-3 border border-border rounded-lg bg-background hover:bg-accent text-left flex items-center gap-3">
                    <RefreshCw className="w-5 h-5 text-blue-500" />
                    <div>
                      <p className="font-medium">Re-cluster Face Groups</p>
                      <p className="text-sm text-muted-foreground">Re-run face clustering with current similarity threshold</p>
                    </div>
                  </button>
                  <button className="w-full px-4 py-3 border border-red-500/30 rounded-lg bg-red-500/5 hover:bg-red-500/10 text-left flex items-center gap-3 text-red-500">
                    <Trash2 className="w-5 h-5" />
                    <div>
                      <p className="font-medium">Delete All Face Data</p>
                      <p className="text-sm text-muted-foreground">Permanently remove all face embeddings and groups (cannot be undone)</p>
                    </div>
                  </button>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Detection Settings</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Min Face Size (pixels)</label>
                    <input
                      type="number"
                      value={settings.min_face_size || '40'}
                      onChange={e => updateSetting('min_face_size', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                      min="20"
                      max="200"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Max Faces Per Image</label>
                    <input
                      type="number"
                      value={settings.max_faces_per_image || '50'}
                      onChange={e => updateSetting('max_faces_per_image', e.target.value)}
                      className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                      min="1"
                      max="100"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="max-w-3xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Database className="w-5 h-5" /> Database Backup</h2>
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg bg-background">
                    <h3 className="font-medium mb-2">Automatic Backups</h3>
                    <div className="space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.auto_backup === 'true'}
                          onChange={e => updateSetting('auto_backup', e.target.checked.toString())}
                          className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                        />
                        <span className="text-sm">Enable automatic daily backups</span>
                      </label>
                      <div className="ml-7 space-y-2">
                        <div>
                          <label className="block text-sm font-medium mb-1">Backup Location</label>
                          <input
                            type="text"
                            value={settings.backup_path || ''}
                            onChange={e => updateSetting('backup_path', e.target.value)}
                            className="w-full max-w-md px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                            placeholder="Default: AppData/PhotoVerse AI/backups"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Retention (days)</label>
                          <input
                            type="number"
                            value={settings.backup_retention_days || '30'}
                            onChange={e => updateSetting('backup_retention_days', e.target.value)}
                            className="w-full max-w-xs px-3 py-2 border border-border rounded bg-background"
                            min="1"
                            max="365"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button onClick={exportCatalog} className="flex-1 px-4 py-3 border border-border rounded-lg bg-background hover:bg-accent flex items-center justify-center gap-2">
                      <Download className="w-5 h-5" />
                      Export Catalog Now
                    </button>
                    <button className="flex-1 px-4 py-3 border border-border rounded-lg bg-background hover:bg-accent flex items-center justify-center gap-2">
                      <Upload className="w-5 h-5" />
                      Import Catalog
                    </button>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Sync Settings</h2>
                <div className="space-y-3">
                  {[
                    { key: 'sync_metadata_changes', label: 'Sync metadata changes to sidecar files (XMP)', default: false },
                    { key: 'watch_for_changes', label: 'Watch folders for external changes', default: true },
                    { key: 'sync_thumbnails', label: 'Include thumbnails in backups', default: true },
                  ].map(item => (
                    <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings[item.key] === (item.default ? 'true' : 'false') || (item.default && settings[item.key] !== 'false')}
                        onChange={e => updateSetting(item.key, e.target.checked.toString())}
                        className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                      />
                      <span className="text-sm">{item.label}</span>
                    </label>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'advanced' && (
            <div className="max-w-3xl space-y-8">
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Shield className="w-5 h-5" /> Advanced Settings</h2>
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg bg-background">
                    <h3 className="font-medium mb-2">Advanced Options</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      These settings can affect application stability. Only change them if you know what you are doing.
                    </p>
                    <div className="space-y-3">
                      {[
                        { key: 'enable_debug_logging', label: 'Enable debug logging', default: false },
                        { key: 'enable_experimental_features', label: 'Enable experimental features', default: false },
                        { key: 'disable_hardware_acceleration', label: 'Disable hardware acceleration (fixes rendering issues)', default: false },
                        { key: 'use_system_ffmpeg', label: 'Use system FFmpeg instead of bundled', default: false },
                        { key: 'use_system_exiftool', label: 'Use system ExifTool instead of bundled', default: false },
                      ].map(item => (
                        <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings[item.key] === 'true'}
                            onChange={e => updateSetting(item.key, e.target.checked.toString())}
                            className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                          />
                          <span className="text-sm">{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-medium mb-2">External Tools</h3>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium mb-1">FFmpeg Path</label>
                        <input
                          type="text"
                          value={settings.ffmpeg_path || ''}
                          onChange={e => updateSetting('ffmpeg_path', e.target.value)}
                          className="w-full max-w-md px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                          placeholder="Auto-detect or enter full path to ffmpeg.exe"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">ExifTool Path</label>
                        <input
                          type="text"
                          value={settings.exiftool_path || ''}
                          onChange={e => updateSetting('exiftool_path', e.target.value)}
                          className="w-full max-w-md px-3 py-2 border border-border rounded bg-background font-mono text-sm"
                          placeholder="Auto-detect or enter full path to exiftool.exe"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-medium mb-2">Database</h3>
                    <div className="space-y-3">
                      <button className="w-full px-4 py-3 border border-border rounded-lg bg-background hover:bg-accent text-left flex items-center justify-center gap-2">
                        <Database className="w-5 h-5" />
                        Run Database Maintenance (VACUUM, REINDEX)
                      </button>
                      <button className="w-full px-4 py-3 border border-red-500/30 rounded-lg bg-red-500/5 hover:bg-red-500/10 text-left flex items-center justify-center gap-2 text-red-500">
                        <Trash2 className="w-5 h-5" />
                        Reset Application Data (Dangerous)
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-lg font-semibold mb-4">Library Statistics</h2>
                {stats && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_media.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Total Media</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_images.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Photos</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_videos.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Videos</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{formatBytes(stats.total_size)}</p>
                      <p className="text-sm text-muted-foreground">Total Size</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_people.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">People</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_albums.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Albums</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.total_duplicates.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Duplicates</p>
                    </div>
                    <div className="p-4 border border-border rounded-lg bg-background">
                      <p className="text-2xl font-bold">{stats.offline_media.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Offline</p>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
